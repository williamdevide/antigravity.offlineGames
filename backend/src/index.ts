import express from 'express';
import cors from 'cors';
import { InMemorySyncStub, type PlayerProfileSnapshot } from './services/syncService.js';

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

// Envia snapshot de progresso do localStorage para sincronização
app.post('/api/sync', async (req, res) => {
  const payload = req.body as Partial<PlayerProfileSnapshot>;
  if (!payload.playerId || !payload.progress) {
    res.status(400).json({ error: 'Campos obrigatórios ausentes: playerId e progress.' });
    return;
  }
  const result = await syncService.saveSnapshot({
    playerId: payload.playerId,
    updatedAt: payload.updatedAt ?? new Date().toISOString(),
    progress: payload.progress,
  });
  res.json(result);
});

app.listen(PORT, () => {
  console.log(`[Offline Arcade Backend] Rodando em http://localhost:${PORT} (modo: ${syncService.mode})`);
});
