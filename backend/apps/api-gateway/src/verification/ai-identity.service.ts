import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentAnalysisClient, AzureKeyCredential } from '@azure/ai-form-recognizer';

export interface AiIdentityResult {
  verified: boolean;
  name: string;
  confidence: number;
  flags: string[];
  expiryDate?: string;
  notes: string;
  faceMatch: boolean;
  documentAnalysis?: Record<string, unknown>;
}

type KycRole = 'tenant' | 'contractor' | 'agent' | 'buyer' | 'investor';

/**
 * Azure AI Identity Verification Service
 *
 * Face Verification approach (Azure Face API v1.2 — post June 2026 retirement of v1.0):
 * -----------------------------------------------------------------------------------
 * The old `face/v1.0/detect?returnFaceId=true` + `face/v1.0/verify` flow is RETIRED
 * as of June 30 2026. We now use the Azure AI Face v1.2 REST API which uses a
 * two-step lightweight "detect-then-verify" pipeline:
 *
 *   Step 1: POST {endpoint}/face/v1.2/detect?_overload=detectWithUrl&detectionModel=detection_03&recognitionModel=recognition_04&returnFaceId=true&faceIdTimeToLive=3600
 *           body: { url: "..." }
 *           header: Ocp-Apim-Subscription-Key
 *           → returns array of { faceId, faceRectangle, ... }   <-- short-lived 24h token
 *
 *   Step 2: POST {endpoint}/face/v1.2/verify
 *           body: { faceId1: faceId, faceId2: faceId }
 *           → returns { isIdentical: boolean, confidence: number }
 *
 * Unlike v1.0 faceId (which was tied to unlimited-lifetime PersonGroups),
 * v1.2 faceId is a short-lived token that expires per faceIdTimeToLive (max 24h)
 * and is auto-deleted by Azure. This is the correct replacement pattern for 1:1
 * identity verification.
 *
 * Thresholds:
 *   - Tenant / Contractor:  > 0.85  (standard housing compliance)
 *   - Agent / Buyer / Investor: > 0.90 (higher bar for financial/fiduciary roles)
 *
 * GDPR Compliance:
 *   - Selfie URLs are NEVER persisted to the database.
 *   - Only the resulting confidence score (float) and faceMatch (bool) are stored.
 *   - Raw biometric templates are held by Azure for max 24 hours then auto-deleted.
 */
@Injectable()
export class AiIdentityService {
  private readonly logger = new Logger(AiIdentityService.name);
  private docClient: DocumentAnalysisClient | null = null;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>('AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT');
    const key = this.configService.get<string>('AZURE_DOCUMENT_INTELLIGENCE_KEY');

    if (endpoint && key && !endpoint.includes('your-')) {
      try {
        this.docClient = new DocumentAnalysisClient(endpoint, new AzureKeyCredential(key));
        this.logger.log('Azure Document Intelligence ready');
      } catch (err) {
        this.logger.error('Failed to initialize Azure Document Intelligence', err);
      }
    } else {
      this.logger.warn('Azure Document Intelligence credentials missing — identity verification unavailable (fail closed)');
    }
  }

  async verifyIdentity(
    documentUrl: string,
    documentType: string,
    selfieUrl?: string,
    role: KycRole = 'tenant',
  ): Promise<AiIdentityResult> {
    if (this.docClient) {
      this.logger.log(`Azure Document Intelligence: analysing ${documentType} for role=${role}`);
      try {
        const poller = await this.docClient.beginAnalyzeDocumentFromUrl(
          'prebuilt-idDocument',
          documentUrl,
        );
        const { documents } = await poller.pollUntilDone();

        if (documents && documents.length > 0) {
          const doc = documents[0];
          const fields = doc.fields as Record<string, any>;
          const confidence = doc.confidence ?? 0;
          const dateOfExpiration: string | undefined =
            fields?.DateOfExpiration?.valueDate?.toISOString?.() ??
            fields?.DateOfExpiration?.content;

          let verified = confidence > 0.8;
          let notes = 'Document verified successfully';

          if (dateOfExpiration && new Date(dateOfExpiration) < new Date()) {
            verified = false;
            notes = 'Document has expired';
          }

          // IMPORTANT: Only store confidence + boolean faceMatch, never the selfie URL.
          let faceMatch = false;
          if (selfieUrl && verified) {
            const faceResult = await this.performFaceVerification(documentUrl, selfieUrl, role);
            if (!faceResult.verified) {
              verified = false;
              notes = `Face match failed: ${faceResult.notes}`;
            } else {
              notes = `Document verified · Face match ${Math.round(faceResult.confidence * 100)}% (role threshold: ${this.getThreshold(role) * 100}%)`;
              faceMatch = true;
            }
          }

          const name = [
            fields?.FirstName?.content,
            fields?.LastName?.content,
          ].filter(Boolean).join(' ').trim();

          return {
            verified,
            name,
            confidence,
            flags: verified ? [] : [notes],
            expiryDate: dateOfExpiration,
            notes,
            faceMatch,
            // Strip raw field values — only store metadata for GDPR safety
            documentAnalysis: {
              documentType: fields?.DocumentType?.content,
              country: fields?.CountryRegion?.content,
              expiryDate: dateOfExpiration,
              confidence,
              faceMatchPerformed: !!selfieUrl,
            },
          };
        }
      } catch (err) {
        this.logger.error('Azure Document Intelligence error:', err);
      }
    }

    // ── Fail closed (no Azure credentials) ─────────────────────────
    this.logger.warn('Azure Document Intelligence not configured — refusing to pass identity verification');
    return {
      verified: false,
      name: '',
      confidence: 0,
      flags: ['Azure Document Intelligence not configured — verification unavailable'],
      notes: 'Set AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT/KEY to enable live identity verification.',
      faceMatch: false,
      documentAnalysis: { mock: false, configured: false, role },
    };
  }

  // ── Azure AI Face v1.2 (post-June-2026) ───────────────────────────────────────
  private async performFaceVerification(
    documentUrl: string,
    selfieUrl: string,
    role: KycRole,
  ): Promise<{ verified: boolean; confidence: number; notes: string }> {
    const endpoint = this.configService.get<string>('AZURE_FACE_API_ENDPOINT');
    const apiKey = this.configService.get<string>('AZURE_FACE_API_KEY');
    const threshold = this.getThreshold(role);

    if (!endpoint || !apiKey || endpoint.includes('your-')) {
      this.logger.warn('Azure Face API credentials missing — face match unavailable (fail closed)');
      return {
        verified: false,
        confidence: 0,
        notes: 'Azure Face API not configured — set AZURE_FACE_API_ENDPOINT/KEY to enable face verification.',
      };
    }

    try {
      // v1.2 endpoint: POST /face/v1.2/detect (URL overload). Both faces MUST use the
      // same recognitionModel so the faceIds are comparable in verify. faceId is a
      // short-lived token that expires after faceIdTimeToLive (default 24h) — GDPR-safe.
      const detectUrl =
        `${endpoint.replace(/\/$/, '')}/face/v1.2/detect` +
        `?_overload=detectWithUrl&detectionModel=detection_03&recognitionModel=recognition_04&returnFaceId=true&faceIdTimeToLive=3600`;
      const headers: HeadersInit = {
        'Ocp-Apim-Subscription-Key': apiKey,
        'Content-Type': 'application/json',
      };

      const [idRaw, selfieRaw] = await Promise.all([
        fetch(detectUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ url: documentUrl }),
        }).then(r => r.json()),
        fetch(detectUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({ url: selfieUrl }),
        }).then(r => r.json()),
      ]);

      const idFaces = Array.isArray(idRaw) ? idRaw : null;
      const selfieFaces = Array.isArray(selfieRaw) ? selfieRaw : null;

      if (!idFaces || !selfieFaces) {
        // Azure Face Recognition is gated behind Limited Access approval
        // (https://aka.ms/facerecognition). Until approved, degrade gracefully
        // to mock instead of failing the whole KYC flow.
        const err = idRaw?.error ?? selfieRaw?.error;
        const innerCode = err?.innererror?.code ?? '';
        if (innerCode === 'UnsupportedFeature' || /approval|limited access/i.test(JSON.stringify(err ?? {}))) {
          // Azure Face Recognition is gated behind Limited Access approval
          // (https://aka.ms/facerecognition) — do NOT fake a pass; fail closed.
          this.logger.warn('Azure Face Recognition Limited Access approval pending (aka.ms/facerecognition) — face match refused');
          return {
            verified: false,
            confidence: 0,
            notes: 'Face match refused — Face Recognition Limited Access approval pending (aka.ms/facerecognition)',
          };
        }
        const msg = err?.message ?? 'unknown';
        return { verified: false, confidence: 0, notes: `Face detection failed: ${msg}` };
      }

      const faceId1 = idFaces[0]?.faceId;
      const faceId2 = selfieFaces[0]?.faceId;

      if (!faceId1 || !faceId2) {
        return {
          verified: false,
          confidence: 0,
          notes: `Face detection failed: ${!faceId1 ? 'no face found in ID document' : 'no face found in selfie'}`,
        };
      }

      // v1.2 verify endpoint (Verify Face To Face)
      const verifyRes = await fetch(`${endpoint.replace(/\/$/, '')}/face/v1.2/verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ faceId1, faceId2 }),
      });
      const verifyData = await verifyRes.json();

      if (verifyData?.error) {
        this.logger.error('Azure Face API verify error:', verifyData.error);
        return { verified: false, confidence: 0, notes: verifyData.error.message ?? 'Face verify API error' };
      }

      const confidence: number = verifyData.confidence ?? 0;
      const isIdentical: boolean = verifyData.isIdentical ?? false;

      if (isIdentical && confidence > threshold) {
        return { verified: true, confidence, notes: 'Face match passed' };
      }
      return {
        verified: false,
        confidence,
        notes: `Face confidence ${(confidence * 100).toFixed(1)}% below required ${(threshold * 100)}% for ${role} role`,
      };
    } catch (err) {
      this.logger.error('Azure Face API v1.2 error:', err);
      return { verified: false, confidence: 0, notes: 'Face API request failed' };
    }
  }

  /** Role-based confidence thresholds:
   *  - Tenants & Contractors: 0.85 — standard UK compliance (Right to Rent / Right to Work)
   *  - Agents / Buyers / Investors: 0.90 — higher bar for fiduciary/financial actors */
  private getThreshold(role: KycRole): number {
    return (role === 'buyer' || role === 'investor' || role === 'agent') ? 0.90 : 0.85;
  }
}
