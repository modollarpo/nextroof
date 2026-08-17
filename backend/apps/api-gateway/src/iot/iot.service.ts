// ============================================================
// NextRoof — IoT Predictive Maintenance Service
// Ingests telemetry from smart meters, boilers, sensors via
// MQTT (self-hosted Mosquitto). Detects anomalies, predicts
// failures 30–90 days ahead, auto-creates maintenance jobs.
// Uses Azure OpenAI for maintenance recommendations.
// ============================================================

import {
  Injectable, Logger, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import Redis from 'ioredis';
import * as mqtt from 'mqtt';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import {
  IoTDevice, IoTTelemetry, MaintenancePrediction, Property, Job,
} from '../common/entities/entities';

export type DeviceType =
  | 'smart_meter_gas' | 'smart_meter_electric' | 'boiler_monitor' | 'water_sensor'
  | 'smoke_detector' | 'co_detector' | 'humidity_sensor' | 'temperature_sensor'
  | 'security_camera' | 'access_control' | 'solar_inverter';

export interface TelemetryReading {
  deviceId:  string;
  metric:    string;
  value:     number;
  unit:      string;
  ts:        string;
  quality?:  number;
  metadata?: Record<string, any>;
}

export interface DeviceHealth {
  deviceId:     string;
  deviceType:   DeviceType;
  status:       string;
  lastSeen:     Date;
  batteryPct?:  number;
  signal?:      number;
  alertCount:   number;
  latestReadings: Record<string, { value: number; unit: string; ts: Date }>;
}

export interface PredictionResult {
  predictionId:       string;
  deviceId:           string;
  propertyId:         string;
  predictionType:     string;
  failureProbability: number;
  predictedFailureAt: Date | null;
  confidence:         number;
  signals:            PredictionSignal[];
  recommendedAction:  string;
  urgency:            string;
  estimatedCostIfIgnored?: number;
  jobCreated:         boolean;
  jobId?:             string;
}

export interface PredictionSignal {
  name:        string;
  value:       number;
  baseline:    number;
  deviation:   number;
  description: string;
}

const ALERT_THRESHOLDS: Record<string, Record<string, { warn: number; critical: number; unit: string }>> = {
  boiler_monitor: {
    flow_temperature:      { warn: 85,   critical: 90,   unit: '°C'  },
    pressure_bar:          { warn: 2.8,  critical: 3.2,  unit: 'bar' },
    pressure_low:          { warn: 0.8,  critical: 0.5,  unit: 'bar' },
    efficiency_pct:        { warn: 75,   critical: 60,   unit: '%'   },
    error_codes_24h:       { warn: 3,    critical: 8,    unit: 'count'},
    ignition_failures_24h: { warn: 2,    critical: 5,    unit: 'count'},
  },
  humidity_sensor: {
    humidity_pct:          { warn: 70,   critical: 80,   unit: '%'   },
  },
  smart_meter_gas: {
    consumption_kwh_daily: { warn: 120,  critical: 180,  unit: 'kWh' },
    spike_multiplier:      { warn: 2.5,  critical: 4.0,  unit: 'x'   },
  },
  smart_meter_electric: {
    consumption_kwh_daily: { warn: 80,   critical: 120,  unit: 'kWh' },
    voltage_v:             { warn: 253,  critical: 260,  unit: 'V'   },
    voltage_low_v:         { warn: 210,  critical: 200,  unit: 'V'   },
  },
  co_detector: {
    co_ppm:                { warn: 10,   critical: 35,   unit: 'ppm' },
  },
  water_sensor: {
    leak_detected:         { warn: 0.5,  critical: 1.0,  unit: 'bool'},
    flow_lpm:              { warn: 30,   critical: 50,   unit: 'L/min'},
  },
};

@Injectable()
export class IoTService {
  private readonly logger = new Logger(IoTService.name);
  private mqttClient: mqtt.MqttClient | null = null;
  private mqttErrorLogged  = false;
  private mqttRetryCount   = 0;
  private readonly MQTT_MAX_NOISY_RETRIES = 3; // log silently after this many failures

  constructor(
    @InjectRepository(IoTDevice)           private deviceRepo: Repository<IoTDevice>,
    @InjectRepository(IoTTelemetry)        private telemetryRepo: Repository<IoTTelemetry>,
    @InjectRepository(MaintenancePrediction) private predictionRepo: Repository<MaintenancePrediction>,
    @InjectRepository(Property)            private propertyRepo: Repository<Property>,
    @InjectRepository(Job)                 private jobRepo: Repository<Job>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
    private config: ConfigService,
    private ds: DataSource,
  ) {
    this.initialiseMqtt();
  }

  // ── MQTT broker connection (self-hosted Mosquitto) ──────────
  private initialiseMqtt(): void {
    const brokerUrl = this.config.get('MQTT_BROKER_URL');
    if (!brokerUrl) {
      this.logger.warn('MQTT_BROKER_URL not configured — IoT ingestion disabled');
      return;
    }

    this.mqttClient = mqtt.connect(brokerUrl, {
      username:  this.config.get('MQTT_USERNAME'),
      password:  this.config.get('MQTT_PASSWORD'),
      clientId:  `nextroof-iot-${process.env.POD_NAME ?? 'local'}`,
      keepalive: 60,
      reconnectPeriod: 5000,
      connectTimeout:  10_000,
      rejectUnauthorized: true,
    });

    this.mqttClient.on('connect', () => {
      this.mqttErrorLogged = false;
      this.mqttRetryCount  = 0;
      this.logger.log('MQTT connected to Mosquitto broker');
      this.mqttClient!.subscribe('nextroof/devices/+/telemetry', { qos: 1 });
      this.mqttClient!.subscribe('nextroof/devices/+/status', { qos: 1 });
      this.mqttClient!.subscribe('nextroof/devices/+/alert', { qos: 2 });
    });

    this.mqttClient.on('message', async (topic, payload) => {
      try {
        await this.handleMqttMessage(topic, payload);
      } catch (err) {
        this.logger.error(`MQTT message error on ${topic}: ${err.message}`);
      }
    });

    this.mqttClient.on('error', err => {
      this.mqttRetryCount++;
      if (!this.mqttErrorLogged) {
        this.logger.warn(
          `MQTT broker unavailable (${brokerUrl}). IoT ingestion paused — will retry silently. ` +
          `Start Mosquitto locally or set MQTT_BROKER_URL to your broker.`,
        );
        this.mqttErrorLogged = true;
      }
      // After max noisy retries, completely silence further reconnect attempts
      if (this.mqttRetryCount > this.MQTT_MAX_NOISY_RETRIES) {
        // suppress — do nothing; mqtt.js handles reconnect internally
      }
    });
    this.mqttClient.on('offline', () => {
      // Only log once, not on every reconnect cycle
      if (this.mqttRetryCount <= 1) this.logger.warn('MQTT offline — waiting for broker');
    });
  }

  private async handleMqttMessage(topic: string, payload: Buffer): Promise<void> {
    const parts    = topic.split('/');
    const deviceId = parts[2];
    const msgType  = parts[3];
    const data     = JSON.parse(payload.toString());

    if (msgType === 'telemetry') {
      await this.ingestTelemetry({ deviceId, ...data });
    } else if (msgType === 'status') {
      await this.deviceRepo.update({ deviceId }, {
        status:       data.status,
        lastSeenAt:   new Date(),
        batteryPct:   data.battery_pct,
        signalStrength: data.signal_strength,
      });
    } else if (msgType === 'alert') {
      await this.handleDeviceAlert(deviceId, data);
    }
  }

  async ingestTelemetry(reading: TelemetryReading): Promise<void> {
    const device = await this.deviceRepo.findOne({ where: { deviceId: reading.deviceId } });
    if (!device) {
      this.logger.warn(`Unknown device: ${reading.deviceId}`);
      return;
    }

    await this.telemetryRepo.save(
      this.telemetryRepo.create({
        deviceId:   reading.deviceId,
        propertyId: device.propertyId,
        ts:         reading.ts ? new Date(reading.ts) : new Date(),
        metric:     reading.metric,
        value:      reading.value,
        unit:       reading.unit,
        quality:    reading.quality ?? 100,
        metadata:   reading.metadata,
      }),
    );

    await this.deviceRepo.update({ deviceId: reading.deviceId }, {
      lastSeenAt:    new Date(),
      lastReadingAt: new Date(),
      status:        'online',
    });

    await this.redis.hset(`iot:device:${reading.deviceId}:latest`, reading.metric, JSON.stringify({
      value: reading.value, unit: reading.unit, ts: new Date().toISOString(),
    }));
    await this.redis.expire(`iot:device:${reading.deviceId}:latest`, 3600);

    await this.checkThresholds(device, reading);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async runPredictions(): Promise<void> {
    this.logger.log('Running IoT maintenance predictions...');
    const activeDevices = await this.deviceRepo.find({ where: { status: 'online' } });

    let predicted = 0, jobsCreated = 0;
    for (const device of activeDevices) {
      try {
        const result = await this.predictForDevice(device);
        if (result) {
          predicted++;
          if (result.jobCreated) jobsCreated++;
        }
      } catch (err) {
        this.logger.error(`Prediction failed for device ${device.deviceId}: ${err.message}`);
      }
    }
    this.logger.log(`Predictions complete: ${predicted} analysed, ${jobsCreated} jobs auto-created`);
  }

  async predictForDevice(device: IoTDevice): Promise<PredictionResult | null> {
    const telemetry = await this.ds.query(
      `SELECT metric, AVG(value) as avg_val, STDDEV(value) as std_val,
              MAX(value) as max_val, MIN(value) as min_val, COUNT(*) as reading_count
       FROM iot.telemetry
       WHERE "deviceId" = $1 AND ts > NOW() - INTERVAL '30 days'
       GROUP BY metric`,
      [device.deviceId],
    );

    if (!telemetry.length) return null;

    const signals  = this.computeSignals(device.deviceType, telemetry);
    if (!signals.length) return null;

    const highestSignal = signals.sort((a, b) => b.deviation - a.deviation)[0];
    const maxDeviation  = highestSignal.deviation;

    const failureProbability = Math.min(0.99, Math.max(0, (maxDeviation - 1) / 3));
    if (failureProbability < 0.2) return null;

    const confidence = Math.min(0.95, Math.max(0.5, telemetry[0].reading_count / 720));

    const predictedFailureAt = failureProbability > 0.7
      ? new Date(Date.now() + (1 - failureProbability) * 30 * 24 * 60 * 60 * 1000)
      : null;

    const urgency = failureProbability > 0.8 ? 'urgent' : failureProbability > 0.6 ? 'normal' : 'low';
    const predType = this.classifyPredictionType(device.deviceType, signals);

    const recommendedAction = await this.generateMaintenanceRecommendation(device, signals, predType);

    const prediction = await this.predictionRepo.save(
      this.predictionRepo.create({
        deviceId:           device.deviceId,
        propertyId:         device.propertyId,
        predictionType:     predType,
        failureProbability,
        predictedFailureAt,
        confidence,
        signals,
        recommendedAction,
        urgency,
      }),
    );

    let jobId: string | undefined;
    let jobCreated = false;

    if (failureProbability > 0.70) {
      const job = await this.autoCreateJob(device, prediction, recommendedAction);
      jobId      = job.id;
      jobCreated = true;
      await this.predictionRepo.update(prediction.id, { jobId });

      await this.kafka.emit('iot.prediction.high_risk', {
        predictionId: prediction.id, deviceId: device.deviceId,
        propertyId: device.propertyId, urgency, failureProbability,
      });
    }

    return {
      predictionId:       prediction.id,
      deviceId:           device.deviceId,
      propertyId:         device.propertyId,
      predictionType:     predType,
      failureProbability,
      predictedFailureAt,
      confidence,
      signals,
      recommendedAction,
      urgency,
      jobCreated,
      jobId,
    };
  }

  async predictByDeviceId(deviceId: string): Promise<PredictionResult | null> {
    const device = await this.deviceRepo.findOne({ where: { deviceId } });
    if (!device) return null;
    return this.predictForDevice(device);
  }

  // ── List predictions for a property ───────────────────────
  async getPropertyPredictions(propertyId: string): Promise<PredictionResult[]> {
    const devices = await this.deviceRepo.find({ where: { propertyId } });
    if (!devices.length) return [];

    const predictions = await this.predictionRepo.find({
      where: { propertyId },
      order: { createdAt: 'DESC' },
      take: 50,
    });

    const deviceByKey = new Map(devices.map(d => [d.deviceId, d]));

    return predictions.map(p => ({
      predictionId:       p.id,
      deviceId:           p.deviceId,
      propertyId:         p.propertyId,
      predictionType:     p.predictionType,
      failureProbability: Number(p.failureProbability ?? 0),
      predictedFailureAt: p.predictedFailureAt,
      confidence:         Number(p.confidence ?? 0),
      signals:            p.signals ?? [],
      recommendedAction:  p.recommendedAction ?? '',
      urgency:            p.urgency ?? 'low',
      jobCreated:         !!p.jobId,
      jobId:              p.jobId ?? undefined,
      acknowledged:       p.acknowledged,
      createdAt:          p.createdAt,
    }));
  }

  async registerDevice(
    propertyId: string, agencyId: string,
    data: Partial<IoTDevice>, commissionedBy: string,
  ): Promise<IoTDevice> {
    const property = await this.propertyRepo.findOne({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const existing = await this.deviceRepo.findOne({ where: { deviceId: data.deviceId } });
    if (existing) throw new BadRequestException('Device ID already registered');

    const device = await this.deviceRepo.save(
      this.deviceRepo.create({
        ...data,
        propertyId,
        agencyId,
        commissionedBy,
        status:      'offline',
        installedAt: new Date(),
      }),
    );

    await this.kafka.emit('iot.device.registered', { deviceId: device.deviceId, propertyId, agencyId });

    this.logger.log(`Device ${device.deviceId} registered for property ${propertyId}`);
    return device;
  }

  async listDevices(agencyId: string, propertyId?: string): Promise<Partial<IoTDevice>[]> {
    return this.deviceRepo.find({
      where: { agencyId, ...(propertyId ? { propertyId } : {}) },
      order: { installedAt: 'DESC' },
    });
  }

  async getPropertyDeviceHealth(propertyId: string): Promise<DeviceHealth[]> {
    const devices = await this.deviceRepo.find({ where: { propertyId } });

    return Promise.all(devices.map(async d => {
      const latestRaw = await this.redis.hgetall(`iot:device:${d.deviceId}:latest`);
      const latestReadings: Record<string, any> = {};
      for (const [k, v] of Object.entries(latestRaw)) {
        try { latestReadings[k] = JSON.parse(v); } catch { /* skip */ }
      }

      const alertCount = await this.predictionRepo.count({
        where: { deviceId: d.deviceId, acknowledged: false },
      });

      return {
        deviceId:       d.deviceId,
        deviceType:     d.deviceType as DeviceType,
        status:         d.status,
        lastSeen:       d.lastSeenAt ?? d.installedAt,
        batteryPct:     d.batteryPct,
        signal:         d.signalStrength,
        alertCount,
        latestReadings,
      };
    }));
  }

  // ── Private helpers ──────────────────────────────────────────

  private computeSignals(deviceType: string, telemetry: any[]): PredictionSignal[] {
    const thresholds = ALERT_THRESHOLDS[deviceType] ?? {};
    const signals: PredictionSignal[] = [];

    for (const row of telemetry) {
      const th = thresholds[row.metric];
      if (!th) continue;
      const baseline  = (th.warn + th.critical) / 2;
      const deviation = Math.abs(Number(row.avg_val) - baseline) / baseline;
      if (deviation > 0.1) {
        signals.push({
          name:        row.metric,
          value:       Number(row.avg_val),
          baseline,
          deviation,
          description: `Avg ${row.metric}: ${Number(row.avg_val).toFixed(2)} ${th.unit} (${deviation > 0 ? '+' : ''}${(deviation * 100).toFixed(0)}% from baseline)`,
        });
      }
    }
    return signals;
  }

  private classifyPredictionType(deviceType: string, signals: PredictionSignal[]): string {
    const topSignal = signals[0]?.name ?? '';
    if (topSignal === 'efficiency_pct' || topSignal === 'ignition_failures_24h') return 'efficiency_degraded';
    if (topSignal === 'error_codes_24h') return 'failure_imminent';
    if (topSignal === 'pressure_bar' || topSignal === 'pressure_low') return 'service_due';
    if (topSignal === 'leak_detected') return 'failure_imminent';
    if (topSignal === 'co_ppm') return 'failure_imminent';
    return 'anomaly';
  }

  // ── Azure OpenAI for maintenance recommendations ──────────
  private async generateMaintenanceRecommendation(
    device: IoTDevice, signals: PredictionSignal[], predType: string,
  ): Promise<string> {
    const defaults: Record<string, string> = {
      efficiency_degraded: 'Schedule boiler service within 30 days to restore efficiency and prevent breakdown.',
      failure_imminent:    'Book emergency inspection immediately — failure risk is high.',
      service_due:         'Arrange routine maintenance service within the next 2 weeks.',
      anomaly:             'Investigate unusual sensor readings — manual inspection recommended.',
    };

    try {
      if (!this.ai.isConfigured()) {
        return defaults[predType] ?? 'Schedule a maintenance inspection.';
      }

      const prompt = `You are a building maintenance expert. Based on IoT sensor data, suggest a one-sentence recommended action.

Device: ${device.deviceType} (${device.manufacturer ?? 'Unknown'} ${device.model ?? ''})
Location: ${device.location ?? 'Unknown'}
Prediction type: ${predType}
Signals: ${signals.map(s => s.description).join('; ')}

Respond with ONLY the recommended action sentence. No explanation.`;

      const result = await this.ai.chatCompletion(
        [{ role: 'user', content: prompt }],
        { maxTokens: 100, temperature: 0.3 },
      );
      return (result.content ?? '').trim() || (defaults[predType] ?? 'Schedule a maintenance inspection.');
    } catch (err) {
      this.logger.warn(`Azure OpenAI recommendation failed: ${err instanceof Error ? err.message : err}`);
      return defaults[predType] ?? 'Schedule a maintenance inspection.';
    }
  }

  private async autoCreateJob(device: IoTDevice, prediction: MaintenancePrediction, action: string): Promise<Job> {
    const property = await this.propertyRepo.findOne({ where: { id: device.propertyId } });

    return this.jobRepo.save(
      this.jobRepo.create({
        agencyId:    device.agencyId,
        propertyId:  device.propertyId,
        title:       `[IoT Alert] ${this.formatDeviceType(device.deviceType)} — ${prediction.predictionType}`,
        description: `Automatically created by IoT predictive maintenance.\n\nDevice: ${device.deviceId}\nLocation: ${device.location}\n\nRecommended action: ${action}\n\nSignals:\n${prediction.signals.map((s: any) => `• ${s.description}`).join('\n')}`,
        category:    this.deviceTypeToJobCategory(device.deviceType),
        urgency:     prediction.urgency as any,
        currency:    property?.currency ?? 'GBP',
        status:      'created',
        notes:       `Prediction confidence: ${(prediction.confidence * 100).toFixed(0)}% | Failure probability: ${(prediction.failureProbability * 100).toFixed(0)}%`,
      }),
    );
  }

  private async checkThresholds(device: IoTDevice, reading: TelemetryReading): Promise<void> {
    const thresholds = ALERT_THRESHOLDS[device.deviceType]?.[reading.metric];
    if (!thresholds) return;

    const isCritical = reading.value >= thresholds.critical;
    const isWarning  = reading.value >= thresholds.warn;

    if (isCritical) {
      await this.kafka.emit('iot.alert.critical', {
        deviceId:   device.deviceId,
        propertyId: device.propertyId,
        metric:     reading.metric,
        value:      reading.value,
        unit:       reading.unit,
        threshold:  thresholds.critical,
      });
      await this.deviceRepo.update({ deviceId: device.deviceId }, { status: 'fault' });
    } else if (isWarning) {
      await this.kafka.emit('iot.alert.warning', {
        deviceId:   device.deviceId,
        propertyId: device.propertyId,
        metric:     reading.metric,
        value:      reading.value,
        threshold:  thresholds.warn,
      });
    }
  }

  private async handleDeviceAlert(deviceId: string, data: any): Promise<void> {
    const device = await this.deviceRepo.findOne({ where: { deviceId } });
    if (!device) return;
    await this.kafka.emit('iot.device.alert', { deviceId, propertyId: device.propertyId, ...data });
  }

  private formatDeviceType(t: string): string {
    return t.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  private deviceTypeToJobCategory(t: string): string {
    const map: Record<string, string> = {
      boiler_monitor:       'plumbing_heating',
      smart_meter_gas:      'gas',
      smart_meter_electric: 'electrical',
      water_sensor:         'plumbing_heating',
      co_detector:          'gas',
      smoke_detector:       'fire_safety',
    };
    return map[t] ?? 'general';
  }
}
