import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BACKUP_CODE_PREFIX,
  canonicalizeJson,
  computeSnapshotChecksum,
  parseAndVerifyBackup,
  serializePortableBackup,
  type PortableBackupSnapshot,
} from '../../services/backupService';
import {
  RECOVERY_CODE_REGEX,
  VAULT_PIN_REGEX,
  generateRecoveryCode,
  isValidRecoveryCode,
  isValidVaultPin,
  normalizeRecoveryCode,
  restoreSnapshotFromCloudVault,
  saveSnapshotToCloudVault,
} from '../../services/cloudVaultService';

function createSampleSnapshot(): PortableBackupSnapshot {
  return {
    schemaVersion: 2,
    exportedAt: '2026-12-29T20:00:00.000Z',
    appVersion: '5.1.0',
    progress: {
      chess: {
        normal: { level: 3, wins: 5, stars: 12, bestScore: 1450 },
      },
      sudoku: {
        hard: { level: 2, wins: 2, stars: 6, bestScore: 980 },
      },
    },
    bonusStars: 120,
    spentStars: 40,
    hintTokens: 7,
    unlockedItems: ['avatar-knight', 'outfit-neon'],
    unlockedFurniture: ['chair-arcade', 'lamp-amber'],
    equippedAvatarId: 'avatar-knight',
    equippedOutfitId: 'outfit-neon',
    equippedPetId: null,
    equippedFurniture: { chair: 'chair-arcade', rug: null },
    houseRoomTheme: 'cozy-amber',
    dailyStreak: 4,
    bestDailyStreak: 9,
    streakShields: 2,
    claimedAchievementIds: ['first-win', 'streak-3'],
    ownedProductIds: ['vip_annual'],
    vipPlanId: 'vip_annual',
    entitlements: {
      tier: 'vip',
      unlimitedEnergy: true,
      adFree: true,
      activePlanId: 'vip_annual',
      founderKitOwned: false,
    },
    favoriteGames: ['chess', 'sudoku'],
    gamePrefs: {
      chess: { showHints: true, boardTheme: 'classic' },
    },
    lastAnnualVipStarsYear: 2026,
  };
}

describe('backupService (portable offline backup)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('canonicalizes JSON keys deterministically regardless of insertion order', async () => {
    const a = canonicalizeJson({ z: 1, a: { d: 2, c: 3 } });
    const b = canonicalizeJson({ a: { c: 3, d: 2 }, z: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"c":3,"d":2},"z":1}');

    const hashA = await computeSnapshotChecksum(a);
    const hashB = await computeSnapshotChecksum(b);
    expect(hashA).toMatch(/^[0-9a-f]{64}$/);
    expect(hashA).toBe(hashB);
  });

  it('round-trips snapshot via ARC1 recovery code with surrounding whitespace', async () => {
    const snapshot = createSampleSnapshot();
    const { code, checksum } = await serializePortableBackup(snapshot);

    expect(code.startsWith(`${BACKUP_CODE_PREFIX}.`)).toBe(true);
    const parsed = await parseAndVerifyBackup(`\n  ${code}  \r\n`);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.checksum).toBe(checksum);
      expect(parsed.snapshot).toEqual(snapshot);
    }
  });

  it('round-trips snapshot via JSON backup file even when object keys are reordered', async () => {
    const snapshot = createSampleSnapshot();
    const { fileJson, checksum } = await serializePortableBackup(snapshot);

    const parsedFile = JSON.parse(fileJson) as {
      format: string;
      version: number;
      checksum: string;
      snapshot: PortableBackupSnapshot;
    };
    const { vipPlanId, ...restSnapshot } = parsedFile.snapshot;
    const reordered = JSON.stringify({
      snapshot: {
        vipPlanId,
        ...restSnapshot,
      },
      checksum: parsedFile.checksum,
      version: parsedFile.version,
      format: parsedFile.format,
    });

    const parsed = await parseAndVerifyBackup(reordered);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.checksum).toBe(checksum);
      expect(parsed.snapshot).toEqual(snapshot);
    }
  });

  it('detects 1-byte tampering in ARC1 code payload and returns invalid_checksum', async () => {
    const snapshot = createSampleSnapshot();
    const { code } = await serializePortableBackup(snapshot);
    const [prefix, payload, checksum] = code.split('.');

    const flipChar = payload[10] === 'A' ? 'B' : 'A';
    const tamperedPayload = `${payload.slice(0, 10)}${flipChar}${payload.slice(11)}`;
    const tamperedCode = `${prefix}.${tamperedPayload}.${checksum}`;

    const result = await parseAndVerifyBackup(tamperedCode);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid_checksum');
    }
  });

  it('detects 1-byte tampering in JSON file snapshot and returns invalid_checksum', async () => {
    const snapshot = createSampleSnapshot();
    const { fileJson } = await serializePortableBackup(snapshot);
    const tampered = fileJson.replace('"bonusStars": 120', '"bonusStars": 121');

    const result = await parseAndVerifyBackup(tampered);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid_checksum');
    }
  });

  it('rejects empty string and invalid formats cleanly', async () => {
    const emptyResult = await parseAndVerifyBackup('   \n\t  ');
    expect(emptyResult.ok).toBe(false);
    if (!emptyResult.ok) {
      expect(emptyResult.reason).toBe('empty');
    }

    const badCode = await parseAndVerifyBackup('ARC9.abc.def');
    expect(badCode.ok).toBe(false);
    if (!badCode.ok) {
      expect(badCode.reason).toBe('invalid_format');
    }

    const badJson = await parseAndVerifyBackup('{not-valid-json');
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.reason).toBe('invalid_format');
    }
  });

  it('produces identical SHA-256 checksum with pure-JS fallback when crypto.subtle is unavailable', async () => {
    const snapshot = createSampleSnapshot();
    const canonical = canonicalizeJson(snapshot);
    const nativeChecksum = await computeSnapshotChecksum(canonical);

    const originalCrypto = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: originalCrypto.getRandomValues.bind(originalCrypto),
    });

    const fallbackChecksum = await computeSnapshotChecksum(canonical);
    expect(fallbackChecksum).toBe(nativeChecksum);

    vi.unstubAllGlobals();
  });
});

describe('cloudVaultService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('generates valid ARC-XXXX-XXXX recovery codes without ambiguous characters', () => {
    for (let i = 0; i < 40; i += 1) {
      const code = generateRecoveryCode();
      expect(code).toMatch(RECOVERY_CODE_REGEX);
      expect(code).not.toMatch(/[01OI]/);
      expect(isValidRecoveryCode(code)).toBe(true);
    }

    expect(normalizeRecoveryCode('  arc-abcd-2345 ')).toBe('ARC-ABCD-2345');
    expect(isValidRecoveryCode('ARC-0BCD-2345')).toBe(false);
    expect(isValidRecoveryCode('ARC-1BCD-2345')).toBe(false);
    expect(isValidRecoveryCode('INVALID')).toBe(false);
  });

  it('validates 4 to 8 numeric digit PINs', () => {
    expect('1234').toMatch(VAULT_PIN_REGEX);
    expect(isValidVaultPin('1234')).toBe(true);
    expect(isValidVaultPin('12345678')).toBe(true);
    expect(isValidVaultPin('123')).toBe(false);
    expect(isValidVaultPin('123456789')).toBe(false);
    expect(isValidVaultPin('12ab')).toBe(false);
  });

  it('returns unconfigured when no cloud sync URL is provided', async () => {
    const snapshot = createSampleSnapshot();
    const saveResult = await saveSnapshotToCloudVault({
      recoveryCode: 'ARC-ABCD-2345',
      pin: '1234',
      snapshot,
      baseUrl: null,
    });
    expect(saveResult.ok).toBe(false);
    if (!saveResult.ok) {
      expect(saveResult.reason).toBe('unconfigured');
    }

    const restoreResult = await restoreSnapshotFromCloudVault({
      recoveryCode: 'ARC-ABCD-2345',
      pin: '1234',
      baseUrl: '   ',
    });
    expect(restoreResult.ok).toBe(false);
    if (!restoreResult.ok) {
      expect(restoreResult.reason).toBe('unconfigured');
    }
  });

  it('returns offline when navigator.onLine is false', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const snapshot = createSampleSnapshot();

    const saveResult = await saveSnapshotToCloudVault({
      recoveryCode: 'ARC-ABCD-2345',
      pin: '1234',
      snapshot,
      baseUrl: 'https://example.invalid',
    });
    expect(saveResult.ok).toBe(false);
    if (!saveResult.ok) {
      expect(saveResult.reason).toBe('offline');
    }

    const restoreResult = await restoreSnapshotFromCloudVault({
      recoveryCode: 'ARC-ABCD-2345',
      pin: '1234',
      baseUrl: 'https://example.invalid',
    });
    expect(restoreResult.ok).toBe(false);
    if (!restoreResult.ok) {
      expect(restoreResult.reason).toBe('offline');
    }
  });
});
