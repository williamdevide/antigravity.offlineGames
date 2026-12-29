import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// Implementação ESM pura (zero TypeScript, zero novas dependências npm) para rodar
// diretamente em ambientes Node 22 sem `--experimental-strip-types`.

const RECOVERY_CODE_REGEX = /^ARC-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const VAULT_PIN_REGEX = /^\d{4,8}$/;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function canonicalizeValue(value) {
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
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      const normalized = canonicalizeValue(value[key]);
      if (normalized !== undefined) {
        sorted[key] = normalized;
      }
    }
    return sorted;
  }
  return undefined;
}

function computeSnapshotChecksum(snapshot) {
  const canonical = JSON.stringify(canonicalizeValue(snapshot));
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function derivePinHash(pin, saltHex) {
  return crypto.scryptSync(pin, saltHex, 64).toString('hex');
}

function verifyPin(pin, saltHex, expectedHashHex) {
  const derived = crypto.scryptSync(pin, saltHex, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

function normalizeRecoveryCode(raw) {
  return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
}

class FileBackedSyncService {
  constructor(dataDir) {
    this.mode = 'file-vault';
    this.dataDir = path.resolve(dataDir ?? process.env.SYNC_DATA_DIR ?? './data/vaults');
  }

  getSafeFilePath(prefix, identifier) {
    const digest = crypto.createHash('sha256').update(identifier, 'utf8').digest('hex');
    return path.join(this.dataDir, `${prefix}-${digest}.json`);
  }

  async ensureDir() {
    await fs.mkdir(this.dataDir, { recursive: true });
  }

  async writeJsonAtomic(filePath, data) {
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

  async readJsonFile(filePath) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      return JSON.parse(content);
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async saveSnapshot(snapshot) {
    const normalized = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    const filePath = this.getSafeFilePath('player', normalized.playerId);
    await this.writeJsonAtomic(filePath, normalized);
    return { synced: true, updatedAt: normalized.updatedAt };
  }

  async loadSnapshot(playerId) {
    const filePath = this.getSafeFilePath('player', playerId);
    return this.readJsonFile(filePath);
  }

  async loadVault(recoveryCode) {
    const filePath = this.getSafeFilePath('vault', recoveryCode);
    return this.readJsonFile(filePath);
  }

  async writeVault(recoveryCode, record) {
    const filePath = this.getSafeFilePath('vault', recoveryCode);
    await this.writeJsonAtomic(filePath, record);
  }
}

class InMemoryFailureLimiter {
  constructor(maxAttempts, windowMs) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.entries = new Map();
  }

  prune(now) {
    for (const [key, entry] of this.entries.entries()) {
      if (now - entry.windowStart >= this.windowMs) {
        this.entries.delete(key);
      }
    }
  }

  isBlocked(key, now = Date.now()) {
    const entry = this.entries.get(key);
    if (!entry) {
      return false;
    }
    if (now - entry.windowStart >= this.windowMs) {
      this.entries.delete(key);
      return false;
    }
    return entry.count >= this.maxAttempts;
  }

  recordFailure(key, now = Date.now()) {
    this.prune(now);
    const entry = this.entries.get(key);
    if (!entry || now - entry.windowStart >= this.windowMs) {
      this.entries.set(key, { count: 1, windowStart: now });
      return 1;
    }
    entry.count += 1;
    return entry.count;
  }

  clear(key) {
    this.entries.delete(key);
  }
}

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const syncService = new FileBackedSyncService();
const vaultRateLimiter = new InMemoryFailureLimiter(RATE_LIMIT_MAX_ATTEMPTS, RATE_LIMIT_WINDOW_MS);

app.use(cors());
app.use(express.json({ limit: '256kb' }));

// Verificação de saúde da API
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'offline-arcade-backend',
    syncMode: syncService.mode,
    timestamp: new Date().toISOString(),
  });
});

// Recupera progresso salvo do jogador
app.get('/api/sync/:playerId', async (req, res) => {
  const playerId = typeof req.params.playerId === 'string' ? req.params.playerId.trim() : '';
  if (playerId.length === 0 || playerId.length > 128) {
    res.status(400).json({ error: 'Identificador de jogador inválido.' });
    return;
  }
  const snapshot = await syncService.loadSnapshot(playerId);
  if (!snapshot) {
    res.status(404).json({ error: 'Perfil não encontrado na camada de sincronização.' });
    return;
  }
  res.json(snapshot);
});

// Envia snapshot de progresso do localStorage/IndexedDB para sincronização persistente
app.post('/api/sync', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Payload inválido: esperado objeto JSON.' });
    return;
  }

  const payload = req.body;
  if (
    typeof payload.playerId !== 'string' ||
    payload.playerId.trim().length === 0 ||
    payload.playerId.trim().length > 128
  ) {
    res.status(400).json({ error: 'Campo obrigatório inválido ou ausente: playerId.' });
    return;
  }
  if (!isPlainObject(payload.progress)) {
    res.status(400).json({ error: 'Campo obrigatório inválido ou ausente: progress deve ser um objeto.' });
    return;
  }
  if (
    payload.schemaVersion !== undefined &&
    (typeof payload.schemaVersion !== 'number' || !Number.isFinite(payload.schemaVersion))
  ) {
    res.status(400).json({ error: 'Campo opcional inválido: schemaVersion deve ser numérico.' });
    return;
  }
  if (payload.gamePrefs !== undefined && !isPlainObject(payload.gamePrefs)) {
    res.status(400).json({ error: 'Campo opcional inválido: gamePrefs deve ser um objeto.' });
    return;
  }
  if (
    payload.favoriteGames !== undefined &&
    (!Array.isArray(payload.favoriteGames) ||
      !payload.favoriteGames.every((id) => typeof id === 'string'))
  ) {
    res.status(400).json({ error: 'Campo opcional inválido: favoriteGames deve ser um array de strings.' });
    return;
  }

  const snapshot = {
    playerId: payload.playerId.trim(),
    updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : new Date().toISOString(),
    progress: payload.progress,
    ...(payload.schemaVersion !== undefined ? { schemaVersion: payload.schemaVersion } : {}),
    ...(payload.gamePrefs !== undefined ? { gamePrefs: payload.gamePrefs } : {}),
    ...(payload.favoriteGames !== undefined ? { favoriteGames: payload.favoriteGames } : {}),
  };

  const result = await syncService.saveSnapshot(snapshot);
  res.json(result);
});

// Salva ou atualiza cofre protegido por código de recuperação + PIN (hash scrypt)
app.post('/api/vault/save', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Payload inválido: esperado objeto JSON.' });
    return;
  }

  const recoveryCode = normalizeRecoveryCode(req.body.recoveryCode);
  const pin = req.body.pin;
  const snapshot = req.body.snapshot;

  if (!RECOVERY_CODE_REGEX.test(recoveryCode)) {
    res.status(400).json({ error: 'Código de recuperação inválido. Formato esperado: ARC-XXXX-XXXX.' });
    return;
  }
  if (typeof pin !== 'string' || !VAULT_PIN_REGEX.test(pin)) {
    res.status(400).json({ error: 'PIN inválido. Deve conter de 4 a 8 dígitos numéricos.' });
    return;
  }
  if (!isPlainObject(snapshot)) {
    res.status(400).json({ error: 'Snapshot inválido: esperado objeto JSON.' });
    return;
  }

  if (vaultRateLimiter.isBlocked(recoveryCode)) {
    res.status(429).json({
      error: 'Muitas tentativas inválidas para este código. Tente novamente em 15 minutos.',
    });
    return;
  }

  const existing = await syncService.loadVault(recoveryCode);
  let pinSalt;
  let pinHash;

  if (existing) {
    if (!verifyPin(pin, existing.pinSalt, existing.pinHash)) {
      vaultRateLimiter.recordFailure(recoveryCode);
      res.status(401).json({ error: 'PIN incorreto para este código de recuperação.' });
      return;
    }
    vaultRateLimiter.clear(recoveryCode);
    pinSalt = existing.pinSalt;
    pinHash = existing.pinHash;
  } else {
    pinSalt = crypto.randomBytes(16).toString('hex');
    pinHash = derivePinHash(pin, pinSalt);
  }

  const updatedAt = new Date().toISOString();
  const checksum = computeSnapshotChecksum(snapshot);

  await syncService.writeVault(recoveryCode, {
    recoveryCode,
    pinSalt,
    pinHash,
    checksum,
    updatedAt,
    snapshot,
  });

  res.json({ ok: true, recoveryCode, updatedAt, checksum });
});

// Restaura cofre validando código de recuperação + PIN via scrypt + timingSafeEqual
app.post('/api/vault/restore', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Payload inválido: esperado objeto JSON.' });
    return;
  }

  const recoveryCode = normalizeRecoveryCode(req.body.recoveryCode);
  const pin = req.body.pin;

  if (!RECOVERY_CODE_REGEX.test(recoveryCode)) {
    res.status(400).json({ error: 'Código de recuperação inválido. Formato esperado: ARC-XXXX-XXXX.' });
    return;
  }
  if (typeof pin !== 'string' || !VAULT_PIN_REGEX.test(pin)) {
    res.status(400).json({ error: 'PIN inválido. Deve conter de 4 a 8 dígitos numéricos.' });
    return;
  }

  if (vaultRateLimiter.isBlocked(recoveryCode)) {
    res.status(429).json({
      error: 'Muitas tentativas inválidas para este código. Tente novamente em 15 minutos.',
    });
    return;
  }

  const existing = await syncService.loadVault(recoveryCode);
  if (!existing) {
    res.status(404).json({ error: 'Cofre não encontrado para este código de recuperação.' });
    return;
  }

  if (!verifyPin(pin, existing.pinSalt, existing.pinHash)) {
    vaultRateLimiter.recordFailure(recoveryCode);
    res.status(401).json({ error: 'PIN incorreto para este código de recuperação.' });
    return;
  }

  vaultRateLimiter.clear(recoveryCode);
  res.json({
    ok: true,
    recoveryCode: existing.recoveryCode,
    updatedAt: existing.updatedAt,
    checksum: existing.checksum,
    snapshot: existing.snapshot,
  });
});

// Tratamento limpo de JSON malformado ou payload acima do limite de 256kb
app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Payload excede o limite máximo de 256kb.' });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'JSON inválido na requisição.' });
    return;
  }
  console.error('[Offline Arcade Backend] Erro interno:', err);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});

app.listen(PORT, () => {
  console.log(
    `[Offline Arcade Backend] Rodando em http://localhost:${PORT} (modo: ${syncService.mode}, dir: ${syncService.dataDir})`,
  );
});
