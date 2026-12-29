/**
 * Offline portable backup (Layer 2) with deterministic canonical JSON
 * and SHA-256 integrity verification. Zero external dependencies.
 */

export const BACKUP_CODE_PREFIX = 'ARC1';
export const BACKUP_FILE_FORMAT = 'offline-arcade-backup';
export const BACKUP_SCHEMA_VERSION = 2;

export interface PortableBackupProgressRecord {
  level: number;
  wins: number;
  stars: number;
  bestScore: number;
}

export interface PortableBackupEntitlements {
  tier: 'free' | 'vip';
  unlimitedEnergy: boolean;
  adFree: boolean;
  activePlanId?: string;
  founderKitOwned?: boolean;
}

export interface PortableBackupSnapshot {
  schemaVersion: 2;
  exportedAt: string;
  appVersion: string;
  progress: Record<string, Record<string, PortableBackupProgressRecord>>;
  bonusStars: number;
  spentStars: number;
  hintTokens: number;
  unlockedItems: string[];
  unlockedFurniture: string[];
  equippedAvatarId: string;
  equippedOutfitId: string;
  equippedPetId: string | null;
  equippedFurniture: Record<string, string | null>;
  houseRoomTheme: string;
  dailyStreak: number;
  bestDailyStreak: number;
  streakShields: number;
  claimedAchievementIds: string[];
  ownedProductIds: string[];
  vipPlanId: string | null;
  entitlements: PortableBackupEntitlements;
  favoriteGames: string[];
  gamePrefs: Record<string, Record<string, unknown>>;
  lastAnnualVipStarsYear: number | null;
}

export type ParseBackupResult =
  | { ok: true; snapshot: PortableBackupSnapshot; checksum: string }
  | {
      ok: false;
      reason: 'empty' | 'invalid_format' | 'invalid_checksum' | 'invalid_snapshot';
      message: string;
    };

const HEX_64_REGEX = /^[0-9a-f]{64}$/i;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function normalizeCanonicalValue(value: unknown): unknown {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const normalized = normalizeCanonicalValue(item);
      return normalized === undefined ? null : normalized;
    });
  }
  if (typeof value === 'object') {
    const withToJson = value as { toJSON?: () => unknown };
    if (typeof withToJson.toJSON === 'function') {
      return normalizeCanonicalValue(withToJson.toJSON());
    }
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const next = normalizeCanonicalValue(record[key]);
      if (next !== undefined) {
        sorted[key] = next;
      }
    }
    return sorted;
  }
  return undefined;
}

/**
 * Serializes any JSON-compatible value with object keys sorted recursively
 * so checksums remain deterministic across key insertion orders.
 */
export function canonicalizeJson(value: unknown): string {
  const normalized = normalizeCanonicalValue(value);
  return JSON.stringify(normalized ?? null);
}

function utf8ToBytes(input: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input);
  }
  const encoded = unescape(encodeURIComponent(input));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    bytes[i] = encoded.charCodeAt(i);
  }
  return bytes;
}

function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return decodeURIComponent(escape(binary));
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!input || !BASE64URL_REGEX.test(input)) {
    return null;
  }
  const padLen = (4 - (input.length % 4)) % 4;
  if (padLen === 3) {
    return null;
  }
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function sha256Fallback(data: Uint8Array): string {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

async function computeBytesSha256(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle && typeof subtle.digest === 'function') {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await subtle.digest('SHA-256', copy.buffer);
    return bytesToHex(new Uint8Array(digest));
  }
  return sha256Fallback(bytes);
}

/**
 * Computes lowercase 64-char hex SHA-256 checksum for a canonical JSON string.
 * Uses Web Crypto API when available and falls back to pure-JS SHA-256 otherwise.
 */
export async function computeSnapshotChecksum(canonicalJson: string): Promise<string> {
  return computeBytesSha256(utf8ToBytes(canonicalJson));
}

function validateAndSanitizeSnapshot(raw: unknown): PortableBackupSnapshot | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  if (!isFiniteNumber(raw.schemaVersion)) {
    return null;
  }
  if (typeof raw.exportedAt !== 'string' || typeof raw.appVersion !== 'string') {
    return null;
  }
  if (!isPlainObject(raw.progress)) {
    return null;
  }

  const progress: Record<string, Record<string, PortableBackupProgressRecord>> = {};
  for (const [gameId, difficulties] of Object.entries(raw.progress)) {
    if (!isPlainObject(difficulties)) {
      return null;
    }
    const sanitizedDiffs: Record<string, PortableBackupProgressRecord> = {};
    for (const [difficulty, rec] of Object.entries(difficulties)) {
      if (
        !isPlainObject(rec) ||
        !isFiniteNumber(rec.level) ||
        !isFiniteNumber(rec.wins) ||
        !isFiniteNumber(rec.stars) ||
        !isFiniteNumber(rec.bestScore)
      ) {
        return null;
      }
      sanitizedDiffs[difficulty] = {
        level: rec.level,
        wins: rec.wins,
        stars: rec.stars,
        bestScore: rec.bestScore,
      };
    }
    progress[gameId] = sanitizedDiffs;
  }

  if (
    !isFiniteNumber(raw.bonusStars) ||
    !isFiniteNumber(raw.spentStars) ||
    !isFiniteNumber(raw.hintTokens) ||
    !isFiniteNumber(raw.dailyStreak) ||
    !isFiniteNumber(raw.bestDailyStreak) ||
    !isFiniteNumber(raw.streakShields)
  ) {
    return null;
  }

  if (
    !isStringArray(raw.unlockedItems) ||
    !isStringArray(raw.unlockedFurniture) ||
    !isStringArray(raw.claimedAchievementIds) ||
    !isStringArray(raw.ownedProductIds) ||
    !isStringArray(raw.favoriteGames)
  ) {
    return null;
  }

  if (
    typeof raw.equippedAvatarId !== 'string' ||
    typeof raw.equippedOutfitId !== 'string' ||
    typeof raw.houseRoomTheme !== 'string'
  ) {
    return null;
  }

  if (raw.equippedPetId !== null && typeof raw.equippedPetId !== 'string') {
    return null;
  }
  if (raw.vipPlanId !== null && typeof raw.vipPlanId !== 'string') {
    return null;
  }
  if (raw.lastAnnualVipStarsYear !== null && !isFiniteNumber(raw.lastAnnualVipStarsYear)) {
    return null;
  }

  if (!isPlainObject(raw.equippedFurniture)) {
    return null;
  }
  const equippedFurniture: Record<string, string | null> = {};
  for (const [slot, itemId] of Object.entries(raw.equippedFurniture)) {
    if (itemId !== null && typeof itemId !== 'string') {
      return null;
    }
    equippedFurniture[slot] = itemId;
  }

  if (!isPlainObject(raw.entitlements)) {
    return null;
  }
  const tier = raw.entitlements.tier;
  if (tier !== 'free' && tier !== 'vip') {
    return null;
  }
  if (
    typeof raw.entitlements.unlimitedEnergy !== 'boolean' ||
    typeof raw.entitlements.adFree !== 'boolean'
  ) {
    return null;
  }
  const entitlements: PortableBackupEntitlements = {
    tier,
    unlimitedEnergy: raw.entitlements.unlimitedEnergy,
    adFree: raw.entitlements.adFree,
    ...(typeof raw.entitlements.activePlanId === 'string'
      ? { activePlanId: raw.entitlements.activePlanId }
      : {}),
    ...(typeof raw.entitlements.founderKitOwned === 'boolean'
      ? { founderKitOwned: raw.entitlements.founderKitOwned }
      : {}),
  };

  if (!isPlainObject(raw.gamePrefs)) {
    return null;
  }
  const gamePrefs: Record<string, Record<string, unknown>> = {};
  for (const [gameId, prefs] of Object.entries(raw.gamePrefs)) {
    if (!isPlainObject(prefs)) {
      return null;
    }
    gamePrefs[gameId] = { ...prefs };
  }

  return {
    schemaVersion: raw.schemaVersion as 2,
    exportedAt: raw.exportedAt,
    appVersion: raw.appVersion,
    progress,
    bonusStars: raw.bonusStars,
    spentStars: raw.spentStars,
    hintTokens: raw.hintTokens,
    unlockedItems: [...raw.unlockedItems],
    unlockedFurniture: [...raw.unlockedFurniture],
    equippedAvatarId: raw.equippedAvatarId,
    equippedOutfitId: raw.equippedOutfitId,
    equippedPetId: raw.equippedPetId,
    equippedFurniture,
    houseRoomTheme: raw.houseRoomTheme,
    dailyStreak: raw.dailyStreak,
    bestDailyStreak: raw.bestDailyStreak,
    streakShields: raw.streakShields,
    claimedAchievementIds: [...raw.claimedAchievementIds],
    ownedProductIds: [...raw.ownedProductIds],
    vipPlanId: raw.vipPlanId,
    entitlements,
    favoriteGames: [...raw.favoriteGames],
    gamePrefs,
    lastAnnualVipStarsYear: raw.lastAnnualVipStarsYear,
  };
}

/**
 * Serializes a portable snapshot into both an ARC1 recovery code and a JSON file payload.
 */
export async function serializePortableBackup(
  snapshot: PortableBackupSnapshot,
): Promise<{ code: string; fileJson: string; checksum: string }> {
  const canonical = canonicalizeJson(snapshot);
  const checksum = await computeSnapshotChecksum(canonical);
  const encodedPayload = bytesToBase64Url(utf8ToBytes(canonical));
  const code = `${BACKUP_CODE_PREFIX}.${encodedPayload}.${checksum}`;
  const fileJson = JSON.stringify(
    {
      format: BACKUP_FILE_FORMAT,
      version: BACKUP_SCHEMA_VERSION,
      checksum,
      snapshot,
    },
    null,
    2,
  );
  return { code, fileJson, checksum };
}

/**
 * Parses and strictly verifies a backup provided as either an ARC1 code
 * or an exported JSON backup file.
 */
export async function parseAndVerifyBackup(input: string): Promise<ParseBackupResult> {
  if (typeof input !== 'string') {
    return { ok: false, reason: 'invalid_format', message: 'Entrada de backup inválida.' };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty', message: 'Nenhum código ou arquivo de backup informado.' };
  }

  // File JSON format
  if (trimmed.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ok: false, reason: 'invalid_format', message: 'Arquivo JSON de backup malformado.' };
    }

    if (
      !isPlainObject(parsed) ||
      parsed.format !== BACKUP_FILE_FORMAT ||
      !isFiniteNumber(parsed.version) ||
      typeof parsed.checksum !== 'string' ||
      !HEX_64_REGEX.test(parsed.checksum) ||
      !isPlainObject(parsed.snapshot)
    ) {
      return { ok: false, reason: 'invalid_format', message: 'Estrutura do arquivo de backup inválida.' };
    }

    const expectedChecksum = parsed.checksum.toLowerCase();
    const canonical = canonicalizeJson(parsed.snapshot);
    const computedChecksum = await computeSnapshotChecksum(canonical);
    if (computedChecksum !== expectedChecksum) {
      return {
        ok: false,
        reason: 'invalid_checksum',
        message: 'Checksum SHA-256 inválido: o arquivo de backup foi alterado ou corrompido.',
      };
    }

    const snapshot = validateAndSanitizeSnapshot(parsed.snapshot);
    if (!snapshot) {
      return {
        ok: false,
        reason: 'invalid_snapshot',
        message: 'Os dados do snapshot de backup estão incompletos ou inválidos.',
      };
    }

    return { ok: true, snapshot, checksum: computedChecksum };
  }

  // Portable ARC1 code format
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== BACKUP_CODE_PREFIX) {
    return {
      ok: false,
      reason: 'invalid_format',
      message: 'Formato de código inválido. Esperado ARC1.<dados>.<checksum>.',
    };
  }

  const [, encodedPayload, rawChecksum] = parts;
  if (!HEX_64_REGEX.test(rawChecksum)) {
    return { ok: false, reason: 'invalid_format', message: 'Assinatura de checksum inválida.' };
  }

  const payloadBytes = base64UrlToBytes(encodedPayload);
  if (!payloadBytes) {
    return { ok: false, reason: 'invalid_format', message: 'Payload base64url inválido.' };
  }

  const expectedChecksum = rawChecksum.toLowerCase();
  const computedChecksum = await computeBytesSha256(payloadBytes);
  if (computedChecksum !== expectedChecksum) {
    return {
      ok: false,
      reason: 'invalid_checksum',
      message: 'Checksum SHA-256 inválido: o código de backup foi alterado ou corrompido.',
    };
  }

  let decodedJson: string;
  let parsedSnapshot: unknown;
  try {
    decodedJson = bytesToUtf8(payloadBytes);
    parsedSnapshot = JSON.parse(decodedJson);
  } catch {
    return { ok: false, reason: 'invalid_snapshot', message: 'Conteúdo do backup não pôde ser decodificado.' };
  }

  const snapshot = validateAndSanitizeSnapshot(parsedSnapshot);
  if (!snapshot) {
    return {
      ok: false,
      reason: 'invalid_snapshot',
      message: 'Os dados do snapshot de backup estão incompletos ou inválidos.',
    };
  }

  return { ok: true, snapshot, checksum: computedChecksum };
}

/**
 * Triggers a browser download for the backup JSON file. Safe no-op in non-DOM environments.
 */
export function downloadBackupFile(fileJson: string, filename?: string): void {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = filename?.trim() || `offline-arcade-backup-${dateStamp}.arcade-backup.json`;
  const blob = new Blob([fileJson], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = safeName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}
