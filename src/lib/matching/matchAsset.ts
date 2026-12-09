import type { Asset, AssetMatchCandidate, AssetMatchResult } from '@/lib/types';

export interface MatchInput {
  rawDescription: string;
  building?: string | null;
  floor?: string | null;
  assetType?: string | null;
}

const ASSET_TYPE_KEYWORDS: Record<string, string[]> = {
  water_cooler: [
    'water cooler',
    'cooler',
    'water dispenser',
    'dispenser',
    'drinking fountain',
    'chilled water',
    'water station',
  ],
  hvac: [
    'hvac',
    'chiller',
    'air conditioner',
    'air conditioning',
    'ac unit',
    'ahu',
    'air handler',
    'ventilation',
  ],
  elevator: ['elevator', 'lift', 'passenger lift', 'elevator car'],
  generator: ['generator', 'genset', 'backup power', 'diesel generator'],
  ups: ['ups', 'uninterruptible power', 'battery backup', 'server power'],
};

function normalizeText(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeBuilding(value: string | null | undefined): string | null {
  const norm = normalizeText(value);
  if (!norm) return null;
  const blockMatch = norm.match(/\b(?:block|bldg|building|blk)\s*([a-z0-9]+)\b/);
  if (blockMatch) {
    return `block ${blockMatch[1]}`;
  }
  return norm;
}

const FLOOR_WORD_TO_NUMBER: Record<string, number> = {
  first: 1,
  one: 1,
  second: 2,
  two: 2,
  third: 3,
  three: 3,
  fourth: 4,
  four: 4,
  fifth: 5,
  five: 5,
  sixth: 6,
  six: 6,
  seventh: 7,
  seven: 7,
  eighth: 8,
  eight: 8,
  ninth: 9,
  nine: 9,
  tenth: 10,
  ten: 10,
};

/**
 * Checks the facility asset inventory to determine whether ground level is
 * represented as "Floor 1" (as in the DEMO seed, where Main Lobby is Floor 1
 * and there is no Floor 0 / Ground asset) rather than "Floor 0" / "Ground".
 */
export function assetDataUsesFloor1ForGround(assets: Asset[]): boolean {
  const hasFloor0OrGround = assets.some((a) =>
    /^(?:floor\s*0|0|ground(?:\s*floor)?|gf|g)$/i.test(a.floor.trim())
  );
  const hasFloor1 = assets.some((a) =>
    /^(?:floor\s*1|1st\s*floor|first\s*floor|1)$/i.test(a.floor.trim())
  );
  return !hasFloor0OrGround && hasFloor1;
}

/**
 * Normalizes floor labels and free-text floor phrases to canonical strings
 * such as "Floor 2", "Floor 1", or "Basement".
 *
 * Ground floor rule: "ground floor" / "G" normalizes to "Floor 1" ONLY when
 * `groundMapsToFloor1` is true (verified against asset data; our seed data uses
 * Floor 1 for Main Lobby and has no Floor 0). Otherwise it normalizes to "Floor 0".
 */
export function normalizeFloor(
  value: string | null | undefined,
  options?: { groundMapsToFloor1?: boolean }
): string | null {
  const norm = normalizeText(value);
  if (!norm) return null;

  const groundTarget = options?.groundMapsToFloor1 ? 'Floor 1' : 'Floor 0';

  const explicitNumMatch =
    norm.match(/\b(?:floor|fl|level|lvl)\s*(\d+)\b/) ||
    norm.match(/\b(\d+)(?:st|nd|rd|th)?\s*(?:floor|fl|level|lvl)\b/) ||
    norm.match(/\b(?:f|l)(\d+)\b/);
  if (explicitNumMatch) {
    return `Floor ${Number(explicitNumMatch[1])}`;
  }

  const wordOrdinalMatch = norm.match(
    /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+(?:floor|fl|level|lvl)\b/
  );
  if (wordOrdinalMatch) {
    return `Floor ${FLOOR_WORD_TO_NUMBER[wordOrdinalMatch[1]]}`;
  }

  const wordCardinalMatch = norm.match(
    /\b(?:floor|fl|level|lvl)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/
  );
  if (wordCardinalMatch) {
    return `Floor ${FLOOR_WORD_TO_NUMBER[wordCardinalMatch[1]]}`;
  }

  if (
    /^g$/.test(norm) ||
    /\b(?:ground\s+(?:floor|fl|level)|ground|gf|floor\s*g|level\s*g|g\s*floor)\b/.test(norm)
  ) {
    return groundTarget;
  }

  if (
    /^b1$/.test(norm) ||
    /\bbasement\b|\bsublevel\b|\b(?:floor|level)\s*b1\b/.test(norm)
  ) {
    return 'Basement';
  }

  if (/^\d+$/.test(norm)) {
    return `Floor ${Number(norm)}`;
  }

  if (norm in FLOOR_WORD_TO_NUMBER) {
    return `Floor ${FLOOR_WORD_TO_NUMBER[norm]}`;
  }

  return null;
}

export function inferAssetTypes(text: string): string[] {
  const norm = normalizeText(text);
  const matchedTypes: string[] = [];

  for (const [assetType, keywords] of Object.entries(ASSET_TYPE_KEYWORDS)) {
    if (norm === assetType || norm === assetType.replace(/_/g, ' ')) {
      matchedTypes.push(assetType);
      continue;
    }
    if (keywords.some((kw) => norm.includes(kw))) {
      matchedTypes.push(assetType);
    }
  }

  return Array.from(new Set(matchedTypes));
}

/**
 * Deterministic asset matcher combining building, floor, and asset-type keywords
 * from structured extraction and/or raw report text.
 * Uncertain, partial, or tied matches are explicitly flagged `needsReview: true`.
 */
export function matchAssetDeterministically(
  input: MatchInput,
  assets: Asset[]
): AssetMatchResult {
  const rawNorm = normalizeText(input.rawDescription);

  const groundMapsToFloor1 = assetDataUsesFloor1ForGround(assets);
  const detectedBuilding =
    normalizeBuilding(input.building) ?? normalizeBuilding(input.rawDescription);
  const detectedFloor =
    normalizeFloor(input.floor, { groundMapsToFloor1 }) ??
    normalizeFloor(input.rawDescription, { groundMapsToFloor1 });
  const detectedTypes = Array.from(
    new Set([
      ...inferAssetTypes(input.assetType ?? ''),
      ...inferAssetTypes(input.rawDescription),
    ])
  );

  const candidates: AssetMatchCandidate[] = assets
    .map((asset) => {
      let score = 0;
      const signals: string[] = [];

      const assetCodeNorm = normalizeText(asset.asset_code);
      if (assetCodeNorm && rawNorm.includes(assetCodeNorm)) {
        score += 50;
        signals.push(`asset_code:${asset.asset_code}`);
      }

      const assetBuildingNorm = normalizeBuilding(asset.building);
      if (detectedBuilding && assetBuildingNorm === detectedBuilding) {
        score += 40;
        signals.push(`building:${asset.building}`);
      }

      const assetFloorNorm = normalizeFloor(asset.floor, { groundMapsToFloor1 });
      if (detectedFloor && assetFloorNorm === detectedFloor) {
        score += 30;
        signals.push(`floor:${asset.floor}`);
      }

      if (detectedTypes.includes(asset.asset_type)) {
        score += 30;
        signals.push(`type:${asset.asset_type}`);
      }

      return {
        assetId: asset.id,
        assetName: asset.name,
        score,
        matchedSignals: signals,
      };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);

  if (candidates.length === 0) {
    return {
      matchedAssetId: null,
      confidence: 'none',
      matchStatus: 'needs_review',
      needsReview: true,
      reason: 'No building, floor, or asset-type keywords matched any known asset.',
      candidates: [],
    };
  }

  const top = candidates[0];
  const second = candidates[1];
  const isCloseTie = Boolean(second && top.score - second.score < 20);

  // Confident match requires building + floor + type (>= 100) or asset code + location/type (>= 90) without a close tie
  if (top.score >= 90 && !isCloseTie) {
    return {
      matchedAssetId: top.assetId,
      confidence: 'high',
      matchStatus: 'matched',
      needsReview: false,
      reason: `Matched ${top.assetName} via ${top.matchedSignals.join(', ')}.`,
      candidates,
    };
  }

  const confidence = top.score >= 60 && !isCloseTie ? 'medium' : 'low';
  const tieNote = isCloseTie
    ? `Multiple close candidates (${top.assetName} vs ${second.assetName}).`
    : `Partial match only (${top.matchedSignals.join(', ')}).`;

  return {
    matchedAssetId: top.assetId,
    confidence,
    matchStatus: 'needs_review',
    needsReview: true,
    reason: `Uncertain match - needs review. ${tieNote}`,
    candidates,
  };
}
