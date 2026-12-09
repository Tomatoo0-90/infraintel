import {
  extractIncidentWithGemini,
  incidentReportInputSchema,
  inferFallbackCategoryAndSeverity,
} from '@/lib/gemini/extractIncident';
import {
  assetDataUsesFloor1ForGround,
  matchAssetDeterministically,
  normalizeFloor,
} from '@/lib/matching/matchAsset';
import { createIncident, getAllData } from '@/lib/db/repository';
import type { AssetMatchResult, Incident } from '@/lib/types';

export interface SubmitIncidentResponse {
  ok: true;
  incident: Incident;
  match: AssetMatchResult;
  extractionError: string | null;
}

export interface SubmitIncidentValidationError {
  ok: false;
  status: 400;
  error: string;
  fieldErrors: Record<string, string[] | undefined>;
}

/**
 * Validates an incoming incident report, runs server-side Gemini extraction
 * (falling back gracefully to `not_analysed` if unavailable or invalid),
 * performs deterministic asset matching, and persists the incident.
 */
export async function handleSubmitIncident(
  rawBody: unknown
): Promise<SubmitIncidentResponse | SubmitIncidentValidationError> {
  const parsed = incidentReportInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid incident report input.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const input = parsed.data;
  const { assets } = await getAllData();

  const geminiResult = await extractIncidentWithGemini(input.rawDescription);
  const fallback = inferFallbackCategoryAndSeverity(input.rawDescription);

  const groundMapsToFloor1 = assetDataUsesFloor1ForGround(assets);
  const building =
    (input.buildingHint && input.buildingHint.trim()) ||
    geminiResult.extraction?.building ||
    null;
  const rawFloor =
    (input.floorHint && input.floorHint.trim()) ||
    geminiResult.extraction?.floor ||
    null;
  const floor =
    normalizeFloor(rawFloor, { groundMapsToFloor1 }) ??
    normalizeFloor(input.rawDescription, { groundMapsToFloor1 });
  const assetType =
    (input.assetTypeHint && input.assetTypeHint.trim()) ||
    geminiResult.extraction?.assetType ||
    null;

  const match = matchAssetDeterministically(
    {
      rawDescription: input.rawDescription,
      building,
      floor,
      assetType,
    },
    assets
  );

  const reportedAtIso = input.reportedAt
    ? new Date(input.reportedAt).toISOString()
    : new Date().toISOString();

  const { incident } = await createIncident({
    asset_id: match.matchedAssetId,
    reported_at: Number.isFinite(new Date(reportedAtIso).getTime())
      ? reportedAtIso
      : new Date().toISOString(),
    reporter_name: input.reporterName?.trim() || 'Demo Ops',
    raw_description: input.rawDescription,
    summary:
      geminiResult.extraction?.summary ??
      input.rawDescription.slice(0, 140),
    extracted_building: building,
    extracted_floor: floor,
    extracted_asset_type: assetType,
    issue_category:
      geminiResult.extraction?.issueCategory ?? fallback.issueCategory,
    severity: geminiResult.extraction?.severity ?? fallback.severity,
    analysis_status: geminiResult.analysisStatus,
    match_status: match.matchStatus,
    match_reason: match.reason,
    is_demo: false,
  });

  return {
    ok: true,
    incident,
    match,
    extractionError: geminiResult.errorReason,
  };
}
