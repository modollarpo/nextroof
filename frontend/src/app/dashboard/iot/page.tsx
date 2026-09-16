'use client';

import { useState, useEffect, useCallback } from 'react';
import { Cpu, Wifi, WifiOff, AlertTriangle, CheckCircle, Zap, Thermometer, Droplets, Flame, Plus, RefreshCw, Bell } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

interface DeviceHealth {
  deviceId: string; deviceType: string; status: string; lastSeen: string;
  batteryPct?: number; alertCount: number;
  latestReadings: Record<string, { value: number; unit: string; ts: string }>;
}

interface Prediction {
  predictionId: string; deviceId: string; predictionType: string;
  failureProbability: number; urgency: string; recommendedAction: string;
  jobCreated: boolean; jobId?: string;
}

const DEVICE_ICONS: Record<string, any> = {
  boiler_monitor:       Flame,
  smart_meter_electric: Zap,
  smart_meter_gas:      Flame,
  humidity_sensor:      Droplets,
  temperature_sensor:   Thermometer,
  co_detector:          AlertTriangle,
  smoke_detector:       AlertTriangle,
  water_sensor:         Droplets,
};

const STATUS_CFG: Record<string, { color: string; bg: string; icon: any; label: string }> = {
  online:   { color: 'text-emerald-700', bg: 'bg-emerald-50', icon: Wifi,    label: 'Online'  },
  offline:  { color: 'text-slate-500',   bg: 'bg-slate-100',  icon: WifiOff, label: 'Offline' },
  fault:    { color: 'text-red-700',     bg: 'bg-red-50',     icon: AlertTriangle, label: 'Fault' },
  maintenance: { color: 'text-amber-700', bg: 'bg-amber-50',  icon: RefreshCw, label: 'Maintenance' },
};

const URGENCY_CFG: Record<string, { badge: string; label: string }> = {
  emergency: { badge: 'bg-red-100 text-red-700',    label: ' Emergency' },
  urgent:    { badge: 'bg-orange-100 text-orange-700', label: '⚠️ Urgent' },
  normal:    { badge: 'bg-blue-100 text-blue-700',   label: ' Normal' },
  low:       { badge: 'bg-slate-100 text-slate-600', label: '✓ Low' },
};

export default function IoTPage() {
  const [propertyId, setPropertyId] = useState('');
  const [devices, setDevices]       = useState<DeviceHealth[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading]       = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [registerForm, setRegisterForm] = useState({ deviceId: '', deviceType: 'boiler_monitor', manufacturer: '', model: '', location: '' });
  const [registering, setRegistering] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const loadDevices = useCallback(async () => {
    if (!propertyId.trim()) return;
    setLoading(true);
    try {
      const [devRes, predRes] = await Promise.all([
        api.get('/iot/property/' + propertyId + '/health'),
        api.get('/iot/property/' + propertyId + '/predictions'),
      ]);
      const devData = devRes.data, predData = predRes.data;
      setDevices(Array.isArray(devData) ? devData : []);
      setPredictions(Array.isArray(predData) ? predData : []);
      setLastRefresh(new Date());
    } catch { setDevices([]); setPredictions([]); toast.error('Failed to load device data'); } finally { setLoading(false); }
  }, [propertyId]);

  // Auto-refresh every 30s
  useEffect(() => {
    if (!propertyId) return;
    const interval = setInterval(loadDevices, 30_000);
    return () => clearInterval(interval);
  }, [propertyId, loadDevices]);

  const registerDevice = async () => {
    if (!propertyId || !registerForm.deviceId) return;
    setRegistering(true);
    try {
      await api.post('/iot/devices', { propertyId, ...registerForm });
      setShowRegister(false);
      loadDevices();
    } finally { setRegistering(false); }
  };

  const onlineCount  = devices.filter(d => d.status === 'online').length;
  const faultCount   = devices.filter(d => d.status === 'fault').length;
  const alertCount   = predictions.filter(p => ['emergency', 'urgent'].includes(p.urgency)).length;

  const DEVICE_TYPES = [
    { value: 'boiler_monitor',       label: 'Boiler Monitor'         },
    { value: 'smart_meter_gas',      label: 'Smart Gas Meter'        },
    { value: 'smart_meter_electric', label: 'Smart Electric Meter'   },
    { value: 'humidity_sensor',      label: 'Humidity Sensor'        },
    { value: 'temperature_sensor',   label: 'Temperature Sensor'     },
    { value: 'co_detector',          label: 'CO Detector'            },
    { value: 'smoke_detector',       label: 'Smoke Detector'         },
    { value: 'water_sensor',         label: 'Water/Leak Sensor'      },
    { value: 'solar_inverter',       label: 'Solar Inverter'         },
  ];

  return (
    <DashboardShell title="IoT Predictive Maintenance" subtitle="Real-time sensor monitoring and AI failure prediction" actions={propertyId ? <div className="flex gap-3"><button onClick={() => setShowRegister(true)} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors"><Plus className="w-4 h-4" /> Register Device</button><button onClick={loadDevices} disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 text-white rounded-xl text-sm font-medium hover:bg-cyan-700 disabled:opacity-50 transition-colors"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button></div> : undefined}>
      <div className="page-container">

      {/* Property input */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
        <div className="flex gap-3">
          <input value={propertyId} onChange={e => setPropertyId(e.target.value)}
            placeholder="Enter property ID to load devices…"
            className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
            onKeyDown={e => e.key === 'Enter' && loadDevices()} />
          <button onClick={loadDevices} disabled={loading || !propertyId.trim()}
            className="px-5 py-2.5 bg-cyan-600 text-white rounded-xl text-sm font-medium hover:bg-cyan-700 disabled:opacity-50 transition-colors">
            Load
          </button>
        </div>
        {lastRefresh && <p className="text-xs text-slate-500 mt-2">Last refreshed: {lastRefresh.toLocaleTimeString()} · Auto-refreshes every 30s</p>}
      </div>

      {devices.length > 0 && (
        <>
          {/* Stats bar */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Total Devices',   value: devices.length,       color: 'text-slate-900'    },
              { label: 'Online',          value: onlineCount,           color: 'text-emerald-600'  },
              { label: 'Faults',          value: faultCount,            color: 'text-red-600'      },
              { label: 'Active Alerts',   value: alertCount,            color: 'text-orange-600'   },
            ].map(s => (
              <div key={s.label} className="bg-white border border-slate-200 rounded-2xl p-4 text-center">
                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Active predictions (high priority) */}
          {alertCount > 0 && (
            <div className="mb-6">
              <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <Bell className="w-4 h-4 text-orange-500" /> Active Alerts
              </h2>
              <div className="space-y-3">
                {predictions.filter(p => ['emergency','urgent'].includes(p.urgency)).map(pred => (
                  <div key={pred.predictionId} className={`bg-white border rounded-2xl p-4 flex items-start gap-4 ${pred.urgency === 'emergency' ? 'border-red-200' : 'border-orange-200'}`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${pred.urgency === 'emergency' ? 'bg-red-50' : 'bg-orange-50'}`}>
                      <AlertTriangle className={`w-5 h-5 ${pred.urgency === 'emergency' ? 'text-red-600' : 'text-orange-600'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${URGENCY_CFG[pred.urgency]?.badge}`}>
                          {URGENCY_CFG[pred.urgency]?.label}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">{pred.deviceId}</span>
                      </div>
                      <p className="text-sm text-slate-800">{pred.recommendedAction}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-xs text-slate-500">Failure probability: <strong>{Math.round(pred.failureProbability * 100)}%</strong></span>
                        {pred.jobCreated && (
                          <span className="text-xs text-emerald-600 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Maintenance job auto-created
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Device grid */}
          <h2 className="font-semibold text-slate-900 mb-3">Device Fleet</h2>
          <div className="grid grid-cols-3 gap-4">
            {devices.map(device => {
              const Icon    = DEVICE_ICONS[device.deviceType] ?? Cpu;
              const stCfg   = STATUS_CFG[device.status] ?? STATUS_CFG.offline;
              const StIcon  = stCfg.icon;
              const readings = Object.entries(device.latestReadings ?? {});
              const hasFault = device.alertCount > 0;

              return (
                <div key={device.deviceId}
                  className={`bg-white border rounded-2xl p-4 ${hasFault ? 'border-red-200 ring-1 ring-red-100' : 'border-slate-200'}`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${stCfg.bg}`}>
                        <Icon className={`w-4 h-4 ${stCfg.color}`} />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-900 capitalize leading-tight">
                          {device.deviceType.replace(/_/g, ' ')}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">{device.deviceId.slice(0, 12)}…</p>
                      </div>
                    </div>
                    <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${stCfg.bg} ${stCfg.color}`}>
                      <StIcon className="w-3 h-3" /> {stCfg.label}
                    </span>
                  </div>

                  {/* Latest readings */}
                  {readings.length > 0 && (
                    <div className="space-y-1.5 mb-3">
                      {readings.slice(0, 3).map(([metric, reading]) => (
                        <div key={metric} className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 capitalize">{metric.replace(/_/g, ' ')}</span>
                          <span className="font-medium text-slate-800">
                            {typeof reading.value === 'number' ? reading.value.toFixed(1) : reading.value} {reading.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span>Last seen {device.lastSeen ? new Date(device.lastSeen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</span>
                    {device.alertCount > 0 && (
                      <span className="flex items-center gap-1 text-red-600 font-medium">
                        <AlertTriangle className="w-3 h-3" /> {device.alertCount} alert{device.alertCount > 1 ? 's' : ''}
                      </span>
                    )}
                    {device.batteryPct != null && (
                      <span className={device.batteryPct < 20 ? 'text-red-500' : ''}>{device.batteryPct}%</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {devices.length === 0 && propertyId && !loading && (
        <div className="text-center py-20">
          <Cpu className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">No devices registered for this property</p>
          <button onClick={() => setShowRegister(true)}
            className="mt-4 px-5 py-2.5 bg-cyan-600 text-white rounded-xl text-sm font-medium hover:bg-cyan-700 transition-colors">
            Register First Device
          </button>
        </div>
      )}

      {/* Register modal */}
      {showRegister && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="font-bold text-lg text-slate-900 mb-5">Register IoT Device</h3>
            <div className="space-y-4">
              {[
                { label: 'Device ID (hardware)',   key: 'deviceId',    placeholder: 'e.g. BOIL-001-PROP-ABC' },
                { label: 'Manufacturer',           key: 'manufacturer',placeholder: 'e.g. Worcester Bosch' },
                { label: 'Model',                  key: 'model',       placeholder: 'e.g. Greenstar 8000' },
                { label: 'Location in property',   key: 'location',    placeholder: 'e.g. Boiler Room, Kitchen' },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{f.label}</label>
                  <input value={(registerForm as any)[f.key]}
                    onChange={e => setRegisterForm(form => ({ ...form, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400" />
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Device Type</label>
                <select value={registerForm.deviceType}
                  onChange={e => setRegisterForm(f => ({ ...f, deviceType: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400">
                  {DEVICE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowRegister(false)}
                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors">
                Cancel
              </button>
              <button onClick={registerDevice} disabled={registering || !registerForm.deviceId}
                className="flex-1 py-2.5 bg-cyan-600 text-white rounded-xl text-sm font-medium hover:bg-cyan-700 disabled:opacity-50 transition-colors">
                {registering ? 'Registering…' : 'Register Device'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div></DashboardShell>
  );
}

