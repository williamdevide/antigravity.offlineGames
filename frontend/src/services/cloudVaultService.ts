/**
 * Cloud Vault client (Layer 3).
 * Never throws unhandled exceptions; degrades cleanly when unconfigured or offline.
 */

import {
  BACKUP_FILE_FORMAT,
  BACKUP_SCHEMA_VERSION,
  canonicalizeJson,
  computeSnapshotChecksum,
  parseAndVerifyBackup,
  type PortableBackupSnapshot,
} from './backupService';

export const RECOVERY_CODE_REGEX = /^ARC-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
export const VAULT_PIN_REGEX = /^\d{4,8}$/;

// Excludes ambiguous characters (0, O, 1, I). Length 32 avoids modulo bias with byte & 31.
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REQUEST_TIMEOUT_MS = 10_000;

export interface CloudVaultSaveParams {
  recoveryCode: string;
  pin: string;
  snapshot: PortableBackupSnapshot;
  baseUrl?: string | null;
}

export type CloudVaultSaveResult =
  | { ok: true; recoveryCode: string; updatedAt: string; checksum: string }
  | {
      ok: false;
      reason:
        | 'unconfigured'
        | 'offline'
        | 'invalid_input'
        | 'unauthorized'
        | 'rate_limited'
        | 'network'
        | 'server_error';
      message: string;
    };

export interface CloudVaultRestoreParams {
  recoveryCode: string;
  pin: string;
  baseUrl?: string | null;
}

export type CloudVaultRestoreResult =
  | {
      ok: true;
      recoveryCode: string;
      updatedAt: string;
      snapshot: PortableBackupSnapshot;
      checksum?: string;
    }
  | {
      ok: false;
      reason:
        | 'unconfigured'
        | 'offline'
        | 'invalid_input'
        | 'not_found'
        | 'unauthorized'
        | 'rate_limited'
        | 'network'
        | 'server_error';
      message: string;
    };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeBaseUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes a recovery code by trimming surrounding whitespace and uppercasing.
 */
export function normalizeRecoveryCode(code: string): string {
  return typeof code === 'string' ? code.trim().toUpperCase() : '';
}

/**
 * Validates a recovery code against `ARC-XXXX-XXXX` (without 0 or 1).
 */
export function isValidRecoveryCode(code: string): boolean {
  return RECOVERY_CODE_REGEX.test(normalizeRecoveryCode(code));
}

/**
 * Validates a vault PIN (4 to 8 ASCII digits).
 */
export function isValidVaultPin(pin: string): boolean {
  return typeof pin === 'string' && VAULT_PIN_REGEX.test(pin);
}

/**
 * Generates a cryptographically random recovery code (`ARC-XXXX-XXXX`)
 * omitting ambiguous characters (`0`, `O`, `1`, `I`).
 */
export function generateRecoveryCode(): string {
  const bytes = new Uint8Array(8);
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b & 31]).join('');
  return `ARC-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

/**
 * Reads `VITE_CLOUD_SYNC_URL` without trailing slashes, or `null` when unset/empty.
 */
export function getCloudSyncBaseUrl(): string | null {
  try {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    const raw = env?.VITE_CLOUD_SYNC_URL;
    return typeof raw === 'string' ? normalizeBaseUrl(raw) : null;
  } catch {
    return null;
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function postVaultJson(
  url: string,
  body: Record<string, unknown>,
): Promise<{ response: Response } | { error: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    return { response };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      error: isAbort
        ? 'Tempo limite excedido ao conectar ao cofre na nuvem.'
        : 'Falha de rede ao conectar ao cofre na nuvem.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function readJsonSafe(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await response.json();
    return isPlainObject(data) ? data : null;
  } catch {
    return null;
  }
}

/**
 * Saves a portable backup snapshot to the remote cloud vault protected by code + PIN.
 */
export async function saveSnapshotToCloudVault(
  params: CloudVaultSaveParams,
): Promise<CloudVaultSaveResult> {
  try {
    const resolvedBaseUrl =
      params.baseUrl !== undefined ? normalizeBaseUrl(params.baseUrl) : getCloudSyncBaseUrl();
    if (!resolvedBaseUrl) {
      return {
        ok: false,
        reason: 'unconfigured',
        message: 'Serviço de cofre na nuvem não configurado neste ambiente.',
      };
    }

    if (isBrowserOffline()) {
      return {
        ok: false,
        reason: 'offline',
        message: 'Sem conexão com a internet. Use o backup portátil offline.',
      };
    }

    const recoveryCode = normalizeRecoveryCode(params.recoveryCode);
    if (!isValidRecoveryCode(recoveryCode) || !isValidVaultPin(params.pin) || !isPlainObject(params.snapshot)) {
      return {
        ok: false,
        reason: 'invalid_input',
        message: 'Informe um código ARC-XXXX-XXXX válido, PIN de 4 a 8 dígitos e snapshot válido.',
      };
    }

    const outcome = await postVaultJson(`${resolvedBaseUrl}/api/vault/save`, {
      recoveryCode,
      pin: params.pin,
      snapshot: params.snapshot,
    });
    if ('error' in outcome) {
      return { ok: false, reason: 'network', message: outcome.error };
    }

    const { response } = outcome;
    const payload = await readJsonSafe(response);

    if (!response.ok) {
      const serverMsg = typeof payload?.error === 'string' ? payload.error : null;
      if (response.status === 401) {
        return {
          ok: false,
          reason: 'unauthorized',
          message: serverMsg ?? 'PIN incorreto para este código de recuperação.',
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          reason: 'rate_limited',
          message: serverMsg ?? 'Muitas tentativas inválidas. Tente novamente em 15 minutos.',
        };
      }
      if (response.status === 400) {
        return {
          ok: false,
          reason: 'invalid_input',
          message: serverMsg ?? 'Dados inválidos enviados ao cofre na nuvem.',
        };
      }
      return {
        ok: false,
        reason: 'server_error',
        message: serverMsg ?? `Erro do servidor (${response.status}) ao salvar no cofre.`,
      };
    }

    if (
      !payload ||
      payload.ok !== true ||
      typeof payload.updatedAt !== 'string' ||
      typeof payload.checksum !== 'string'
    ) {
      return {
        ok: false,
        reason: 'server_error',
        message: 'Resposta inesperada do servidor ao salvar no cofre.',
      };
    }

    return {
      ok: true,
      recoveryCode: typeof payload.recoveryCode === 'string' ? payload.recoveryCode : recoveryCode,
      updatedAt: payload.updatedAt,
      checksum: payload.checksum,
    };
  } catch {
    return {
      ok: false,
      reason: 'network',
      message: 'Erro inesperado ao salvar no cofre na nuvem.',
    };
  }
}

/**
 * Restores a portable backup snapshot from the remote cloud vault using code + PIN.
 */
export async function restoreSnapshotFromCloudVault(
  params: CloudVaultRestoreParams,
): Promise<CloudVaultRestoreResult> {
  try {
    const resolvedBaseUrl =
      params.baseUrl !== undefined ? normalizeBaseUrl(params.baseUrl) : getCloudSyncBaseUrl();
    if (!resolvedBaseUrl) {
      return {
        ok: false,
        reason: 'unconfigured',
        message: 'Serviço de cofre na nuvem não configurado neste ambiente.',
      };
    }

    if (isBrowserOffline()) {
      return {
        ok: false,
        reason: 'offline',
        message: 'Sem conexão com a internet. Use o backup portátil offline.',
      };
    }

    const recoveryCode = normalizeRecoveryCode(params.recoveryCode);
    if (!isValidRecoveryCode(recoveryCode) || !isValidVaultPin(params.pin)) {
      return {
        ok: false,
        reason: 'invalid_input',
        message: 'Informe um código ARC-XXXX-XXXX válido e PIN de 4 a 8 dígitos.',
      };
    }

    const outcome = await postVaultJson(`${resolvedBaseUrl}/api/vault/restore`, {
      recoveryCode,
      pin: params.pin,
    });
    if ('error' in outcome) {
      return { ok: false, reason: 'network', message: outcome.error };
    }

    const { response } = outcome;
    const payload = await readJsonSafe(response);

    if (!response.ok) {
      const serverMsg = typeof payload?.error === 'string' ? payload.error : null;
      if (response.status === 404) {
        return {
          ok: false,
          reason: 'not_found',
          message: serverMsg ?? 'Cofre não encontrado para este código de recuperação.',
        };
      }
      if (response.status === 401) {
        return {
          ok: false,
          reason: 'unauthorized',
          message: serverMsg ?? 'PIN incorreto para este código de recuperação.',
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          reason: 'rate_limited',
          message: serverMsg ?? 'Muitas tentativas inválidas. Tente novamente em 15 minutos.',
        };
      }
      if (response.status === 400) {
        return {
          ok: false,
          reason: 'invalid_input',
          message: serverMsg ?? 'Dados inválidos enviados ao cofre na nuvem.',
        };
      }
      return {
        ok: false,
        reason: 'server_error',
        message: serverMsg ?? `Erro do servidor (${response.status}) ao restaurar cofre.`,
      };
    }

    if (
      !payload ||
      payload.ok !== true ||
      typeof payload.updatedAt !== 'string' ||
      !isPlainObject(payload.snapshot)
    ) {
      return {
        ok: false,
        reason: 'server_error',
        message: 'Resposta inesperada do servidor ao restaurar cofre.',
      };
    }

    const computedChecksum = await computeSnapshotChecksum(canonicalizeJson(payload.snapshot));
    if (typeof payload.checksum === 'string' && payload.checksum.length > 0) {
      if (computedChecksum !== payload.checksum.toLowerCase()) {
        return {
          ok: false,
          reason: 'server_error',
          message: 'Falha na verificação de integridade (SHA-256) do cofre na nuvem.',
        };
      }
    }

    const verified = await parseAndVerifyBackup(
      JSON.stringify({
        format: BACKUP_FILE_FORMAT,
        version: BACKUP_SCHEMA_VERSION,
        checksum: computedChecksum,
        snapshot: payload.snapshot,
      }),
    );
    if (!verified.ok) {
      return {
        ok: false,
        reason: 'server_error',
        message: 'Os dados recebidos do cofre na nuvem estão em formato inválido.',
      };
    }

    return {
      ok: true,
      recoveryCode: typeof payload.recoveryCode === 'string' ? payload.recoveryCode : recoveryCode,
      updatedAt: payload.updatedAt,
      snapshot: verified.snapshot,
      checksum: verified.checksum,
    };
  } catch {
    return {
      ok: false,
      reason: 'network',
      message: 'Erro inesperado ao restaurar o cofre na nuvem.',
    };
  }
}
