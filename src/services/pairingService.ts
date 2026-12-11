import type { PairedDevice, PairingRequest } from '@/types';
import { api, isMockMode } from './api';
import { serverNow } from './serverClock';

/**
 * Pareamento de TV sem senha:
 * 1. A TV pede um código curto (`createPairingRequest`) e mostra QR code + código.
 * 2. Alguém da equipe, com o login do painel, aprova no celular (`approvePairing`).
 * 3. A TV recebe um token só de leitura, restrito à Fila TV, válido até ser revogado.
 *
 * No modo simulado, o "servidor" é o localStorage (funciona entre abas do mesmo navegador).
 */
const TOKEN_KEY = 'umclique:device-token';
const DEVICE_KEY = 'umclique:device-id';
const REQ_KEY = 'umclique:mock-pairing-requests';
const DEV_KEY = 'umclique:mock-devices';

const read = <T,>(k: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? '') as T;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const nowIso = () => new Date(serverNow()).toISOString();

function shortCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export const deviceSession = {
  token: () => localStorage.getItem(TOKEN_KEY),
  deviceId: () => localStorage.getItem(DEVICE_KEY),
  save(token: string, deviceId: string) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(DEVICE_KEY, deviceId);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(DEVICE_KEY);
  },
};

export async function createPairingRequest(): Promise<PairingRequest> {
  if (!isMockMode) return (await api.post<PairingRequest>('/devices/pairing')).data;
  const req: PairingRequest = { code: shortCode(), createdAt: nowIso(), status: 'pending' };
  write(REQ_KEY, { ...read<Record<string, PairingRequest>>(REQ_KEY, {}), [req.code]: req });
  return req;
}

export async function getPairingRequest(code: string): Promise<PairingRequest | null> {
  if (!isMockMode) return (await api.get<PairingRequest>(`/devices/pairing/${code}`)).data;
  const req = read<Record<string, PairingRequest>>(REQ_KEY, {})[code.toUpperCase()];
  if (!req) return null;
  const expired = serverNow() - new Date(req.createdAt).getTime() > 10 * 60_000;
  return expired && req.status === 'pending' ? { ...req, status: 'expired' } : req;
}

/** Exige a sessão do login da equipe (enviada pelo cabeçalho Authorization). */
export async function approvePairing(code: string, deviceName: string, approver: string): Promise<void> {
  if (!isMockMode) {
    await api.post(`/devices/pairing/${code}/approve`, { deviceName, approvedBy: approver });
    return;
  }
  const reqs = read<Record<string, PairingRequest>>(REQ_KEY, {});
  const req = await getPairingRequest(code);
  if (!req || req.status !== 'pending') throw new Error('Código inválido ou expirado. Gere um novo código na TV.');
  const device: PairedDevice = {
    id: `tv_${crypto.randomUUID().slice(0, 8)}`,
    name: deviceName || 'TV do suporte',
    pairedAt: nowIso(),
    lastSeenAt: nowIso(),
    approvedBy: approver,
    scope: 'fila-tv:read',
  };
  write(DEV_KEY, [...read<PairedDevice[]>(DEV_KEY, []), device]);
  reqs[req.code] = { ...req, status: 'approved', deviceId: device.id, deviceToken: `dvt_${crypto.randomUUID()}` };
  write(REQ_KEY, reqs);
}

export async function listDevices(): Promise<PairedDevice[]> {
  if (!isMockMode) return (await api.get<PairedDevice[]>('/devices')).data;
  return read<PairedDevice[]>(DEV_KEY, []);
}

export async function revokeDevice(id: string): Promise<void> {
  if (!isMockMode) {
    await api.delete(`/devices/${id}`);
    return;
  }
  write(DEV_KEY, read<PairedDevice[]>(DEV_KEY, []).filter((d) => d.id !== id));
}

/** A TV confirma periodicamente que ainda tem acesso (e registra o último acesso). */
export async function heartbeat(): Promise<boolean> {
  const id = deviceSession.deviceId();
  if (!id) return false;
  if (!isMockMode) {
    try {
      await api.post('/devices/heartbeat');
      return true;
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      return status !== 401 && status !== 403; // sem rede: mantém o acesso
    }
  }
  const devices = read<PairedDevice[]>(DEV_KEY, []);
  const d = devices.find((x) => x.id === id);
  if (!d) return false;
  d.lastSeenAt = nowIso();
  write(DEV_KEY, devices);
  return true;
}
