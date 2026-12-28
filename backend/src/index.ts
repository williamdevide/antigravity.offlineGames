import express from 'express';
import cors from 'cors';
import type { PlayerProfileSnapshot } from './services/syncService.js';

// Compatível com Node 22 (`--experimental-strip-types` em src/*.ts) e build compilado (dist/*.js)
const syncModulePath = import.meta.url.endsWith('.ts')
  ? './services/syncService.ts'
  : './services/syncService.js';
const { InMemorySyncStub } = (await import(syncModulePath)) as typeof import('./services/syncService.js');

// Servidor HTTP leve preparado para futura sincronização com Firebase Auth + Firestore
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Envia snapshot de progresso do localStorage para sincronização
app.post('/api/sync', async (req, res) => {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Payload inválido: esperado objeto JSON.' });
    return;
  }

  const payload = req.body as Partial<PlayerProfileSnapshot>;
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

  const snapshot: PlayerProfileSnapshot = {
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
