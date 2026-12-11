import crypto from 'node:crypto';
import path from 'node:path';
import { config } from './config';
import { jsonFile } from './store/jsonFile';

/** Comparação em tempo constante (não vaza o tamanho nem a posição da diferença). */
export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}

/** Sessões do login único: sem expiração, revogadas no logout. Guardamos só o hash do token. */
const sessions = jsonFile<string[]>(path.join(config.dataDir, 'sessions.json'), []);
const hash = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export function login(username: string, password: string): string | null {
  if (!config.panelUsername || !config.panelPassword) return null;
  const ok = safeEqual(username.trim().toLowerCase(), config.panelUsername.toLowerCase()) && safeEqual(password, config.panelPassword);
  if (!ok) return null;
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.write([...sessions.read(), hash(token)]);
  return token;
}

export function isValidSession(token: string | null): boolean {
  return !!token && sessions.read().includes(hash(token));
}

export function logout(token: string | null): void {
  if (token) sessions.write(sessions.read().filter((h) => h !== hash(token)));
}

export function bearer(header: string | undefined): string | null {
  const m = /^Bearer\s+(.+)$/i.exec(header ?? '');
  return m ? m[1].trim() : null;
}
