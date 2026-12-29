import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Contrato extensível de sincronização em nuvem (arquivo local atômico ou Firebase Firestore).
 * Permite plugar credenciais reais futuramente sem alterar a arquitetura offline-first do frontend.
 */

export type GameId = string;
export type Difficulty = 'easy' | 'normal' | 'hard' | 'extraHard';

export interface GameProgressRecord {
  level: number;
  wins: number;
  stars: number;
  bestScore: number;
}

export interface PlayerProfileSnapshot {
  playerId: string;
  updatedAt: string;
  schemaVersion?: number;
  progress: Record<GameId, Record<Difficulty, GameProgressRecord>>;
  gamePrefs?: Record<string, Record<string, unknown>>;
  favoriteGames?: string[];
}

export interface VaultRecord {
  recoveryCode: string;
  pinSalt: string;
  pinHash: string;
  checksum: string;
  updatedAt: string;
  snapshot: Record<string, unknown>;
}

export interface VaultSaveRequest {
  recoveryCode: string;
  pin: string;
  snapshot: Record<string, unknown>;
}

export interface VaultRestoreRequest {
  recoveryCode: string;
  pin: string;
}

export type VaultSaveResult =
  | { ok: true; recoveryCode: string; updatedAt: string; checksum: string }
  | { ok: false; status: 400 | 401; error: string };

export type VaultRestoreResult =
  | {
      ok: true;
      recoveryCode: string;
      updatedAt: string;
      checksum: string;
      snapshot: Record<string, unknown>;
    }
  | { ok: false; status: 400 | 401 | 404; error: string };

export interface ISyncService {
  readonly mode: 'offline-stub' | 'file-vault' | 'firebase-firestore';
  saveSnapshot(snapshot: PlayerProfileSnapshot): Promise<{ synced: boolean; updatedAt: string }>;
  loadSnapshot(playerId: string): Promise<PlayerProfileSnapshot | null>;
}

export const RECOVERY_CODE_REGEX = /^ARC-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
export const VAULT_PIN_REGEX = /^\d{4,8}$/;

function canonicalizeValue(value: unknown): unknown {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const normalized = canonicalizeValue(item);
      return normalized === undefined ? null : normalized;
    });
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      const normalized = canonicalizeValue(obj[key]);
      if (normalized !== undefined) {
        sorted[key] = normalized;
      }
    }
    return sorted;
  }
  return undefined;
}

function computeChecksum(snapshot: Record<string, unknown>): string {
  const canonical = JSON.stringify(canonicalizeValue(snapshot));
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function hashPin(pin: string, saltHex: string): string {
  return crypto.scryptSync(pin, saltHex, 64).toString('hex');
}

function verifyPin(pin: string, saltHex: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(pin, saltHex, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Implementação local em memória de referência.
 */
export class InMemorySyncStub implements ISyncService {
  public readonly mode = 'offline-stub' as const;
  private readonly store = new Map<string, PlayerProfileSnapshot>();

  async saveSnapshot(snapshot: PlayerProfileSnapshot): Promise<{ synced: boolean; updatedAt: string }> {
    const normalized: PlayerProfileSnapshot = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(snapshot.playerId, normalized);
    return { synced: true, updatedAt: normalized.updatedAt };
  }

  async loadSnapshot(playerId: string): Promise<PlayerProfileSnapshot | null> {
    return this.store.get(playerId) ?? null;
  }
}

/**
 * Implementação persistente em disco com escrita atômica (.tmp -> rename)
 * e hash scrypt com salt aleatório de 16 bytes para PINs de cofre.
 */
export class FileBackedSyncService implements ISyncService {
  public readonly mode = 'file-vault' as const;
  private readonly dataDir: string;

  constructor(dataDir?: string) {
    this.dataDir = path.resolve(dataDir ?? process.env.SYNC_DATA_DIR ?? './data/vaults');
  }

  private getSafeFilePath(prefix: 'player' | 'vault', identifier: string): string {
    const digest = crypto.createHash('sha256').update(identifier, 'utf8').digest('hex');
    return path.join(this.dataDir, `${prefix}-${digest}.json`);
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
  }

  private async writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    const serialized = JSON.stringify(data, null, 2);
    try {
      await fs.writeFile(tmpPath, serialized, 'utf8');
      await fs.rename(tmpPath, filePath);
    } catch (err) {
      await fs.unlink(tmpPath).catch(() => {});
      throw err;
    }
  }

  private async readJsonFile<T>(filePath: string): Promise<T | null> {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      return JSON.parse(content) as T;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async saveSnapshot(snapshot: PlayerProfileSnapshot): Promise<{ synced: boolean; updatedAt: string }> {
    const normalized: PlayerProfileSnapshot = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    const filePath = this.getSafeFilePath('player', normalized.playerId);
    await this.writeJsonAtomic(filePath, normalized);
    return { synced: true, updatedAt: normalized.updatedAt };
  }

  async loadSnapshot(playerId: string): Promise<PlayerProfileSnapshot | null> {
    const filePath = this.getSafeFilePath('player', playerId);
    return this.readJsonFile<PlayerProfileSnapshot>(filePath);
  }

  async saveVault(request: VaultSaveRequest): Promise<VaultSaveResult> {
    const recoveryCode = request.recoveryCode.trim().toUpperCase();
    if (!RECOVERY_CODE_REGEX.test(recoveryCode)) {
      return { ok: false, status: 400, error: 'Código de recuperação inválido.' };
    }
    if (!VAULT_PIN_REGEX.test(request.pin)) {
      return { ok: false, status: 400, error: 'PIN inválido: esperado entre 4 e 8 dígitos numéricos.' };
    }

    const filePath = this.getSafeFilePath('vault', recoveryCode);
    const existing = await this.readJsonFile<VaultRecord>(filePath);

    let pinSalt: string;
    let pinHash: string;
    if (existing) {
      if (!verifyPin(request.pin, existing.pinSalt, existing.pinHash)) {
        return { ok: false, status: 401, error: 'PIN incorreto para este cofre.' };
      }
      pinSalt = existing.pinSalt;
      pinHash = existing.pinHash;
    } else {
      pinSalt = crypto.randomBytes(16).toString('hex');
      pinHash = hashPin(request.pin, pinSalt);
    }

    const updatedAt = new Date().toISOString();
    const checksum = computeChecksum(request.snapshot);
    const record: VaultRecord = {
      recoveryCode,
      pinSalt,
      pinHash,
      checksum,
      updatedAt,
      snapshot: request.snapshot,
    };

    await this.writeJsonAtomic(filePath, record);
    return { ok: true, recoveryCode, updatedAt, checksum };
  }

  async restoreVault(request: VaultRestoreRequest): Promise<VaultRestoreResult> {
    const recoveryCode = request.recoveryCode.trim().toUpperCase();
    if (!RECOVERY_CODE_REGEX.test(recoveryCode)) {
      return { ok: false, status: 400, error: 'Código de recuperação inválido.' };
    }
    if (!VAULT_PIN_REGEX.test(request.pin)) {
      return { ok: false, status: 400, error: 'PIN inválido: esperado entre 4 e 8 dígitos numéricos.' };
    }

    const filePath = this.getSafeFilePath('vault', recoveryCode);
    const existing = await this.readJsonFile<VaultRecord>(filePath);
    if (!existing) {
      return { ok: false, status: 404, error: 'Cofre não encontrado.' };
    }
    if (!verifyPin(request.pin, existing.pinSalt, existing.pinHash)) {
      return { ok: false, status: 401, error: 'PIN incorreto para este cofre.' };
    }

    return {
      ok: true,
      recoveryCode: existing.recoveryCode,
      updatedAt: existing.updatedAt,
      checksum: existing.checksum,
      snapshot: existing.snapshot,
    };
  }
}
