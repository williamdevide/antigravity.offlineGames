import express from 'express';
import cors from 'cors';

// Implementação ESM pura (zero TypeScript) para rodar diretamente em ambientes
// Node 22 sem `--experimental-strip-types` (ex.: systemd com `npm install --omit=dev`).
class InMemorySyncStub {
  constructor() {
    this.mode = 'offline-stub';
    this.store = new Map();
  }

  async saveSnapshot(snapshot) {
    const normalized = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(snapshot.playerId, normalized);
    return { synced: true, updatedAt: normalized.updatedAt };
  }

  async loadSnapshot(playerId) {
    return this.store.get(playerId) ?? null;
  }
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const syncService = new InMemorySyncStub();

app.use(cors());
app.use(express.json());

// Verificação de saúde da API
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'offline-arcade-backend',
    syncMode: syncService.mode,
    timestamp: new Date().toISOString(),
  });
});

// Recupera progresso salvo do jogador (stub extensível para Firestore)
app.get('/api/sync/:playerId', async (req, res) => {
  const snapshot = await syncService.loadSnapshot(req.params.playerId);
  if (!snapshot) {
    res.status(404).json({ error: 'Perfil não encontrado na camada de sincronização.' });
    return;
  }
  res.json(snapshot);
});

// Envia snapshot de progresso do localStorage/IndexedDB para sincronização
app.post('/api/sync', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Payload inválido: esperado objeto JSON.' });
    return;
  }

  const payload = req.body;
  if (typeof payload.playerId !== 'string' || payload.playerId.trim().length === 0) {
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

app.listen(PORT, () => {
  console.log(`[Offline Arcade Backend] Rodando em http://localhost:${PORT} (modo: ${syncService.mode})`);
});
