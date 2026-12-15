import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Login da equipe (Vercel Function): roda só no servidor, as credenciais nunca vão para o navegador.
 *
 *   POST /api/auth/login    { username, password } → { token }
 *   GET  /api/auth/session  Authorization: Bearer <token> → { user } | 401
 *   POST /api/auth/logout   → { ok: true } (sessão sem estado: o navegador apaga o token)
 *
 * Hoje existe um acesso geral de admin vindo das variáveis de ambiente da Vercel
 * (`email_login` / `senha_login`, ou `ADMIN_EMAIL` / `ADMIN_PASSWORD`).
 * Para passar a usar usuários do Supabase (Postgres), troque apenas `findUser`.
 * A sessão é assinada com `AUTH_SECRET` (ou, se ausente, com a senha do admin:
 * trocar a senha derruba todas as sessões abertas).
 */

interface User {
  email: string;
  role: 'admin';
}

const env = (...keys: string[]) => keys.map((k) => process.env[k]?.trim()).find(Boolean) ?? '';
const adminEmail = () => env('email_login', 'ADMIN_EMAIL');
const adminPassword = () => env('senha_login', 'ADMIN_PASSWORD');
const secret = () => env('AUTH_SECRET') || adminPassword();

function safeEqual(a: string, b: string): boolean {
  const ha = createHmac('sha256', 'cmp').update(a).digest();
  const hb = createHmac('sha256', 'cmp').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Ponto único de troca para o Supabase: buscar o usuário e conferir a senha (hash) no Postgres. */
async function findUser(username: string, password: string): Promise<User | null> {
  const email = adminEmail();
  const pass = adminPassword();
  if (!email || !pass) return null;
  const okUser = safeEqual(username.trim().toLowerCase(), email.toLowerCase());
  const okPass = safeEqual(password, pass);
  return okUser && okPass ? { email, role: 'admin' } : null;
}

const b64 = (s: string) => Buffer.from(s).toString('base64url');
const sign = (data: string) => createHmac('sha256', secret()).update(data).digest('base64url');

function issueToken(user: User): string {
  const payload = b64(JSON.stringify({ sub: user.email, role: user.role, iat: Date.now() }));
  return `${payload}.${sign(payload)}`;
}

function readToken(header: string | null): User | null {
  const token = header?.replace(/^Bearer\s+/i, '') ?? '';
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !secret() || !safeEqual(sig, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string; role: 'admin' };
    return { email: data.sub, role: data.role };
  } catch {
    return null;
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const action = (req: Request) => new URL(req.url).pathname.split('/').filter(Boolean).pop();

export async function POST(req: Request): Promise<Response> {
  switch (action(req)) {
    case 'login': {
      if (!adminEmail() || !adminPassword()) return json({ error: 'Login não configurado no servidor.' }, 500);
      const body = (await req.json().catch(() => ({}))) as { username?: unknown; password?: unknown };
      const username = typeof body.username === 'string' ? body.username : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const user = await findUser(username, password);
      if (!user) return json({ error: 'Usuário ou senha incorretos.' }, 401);
      return json({ token: issueToken(user), user });
    }
    case 'logout':
      return json({ ok: true });
    default:
      return json({ error: 'Não encontrado.' }, 404);
  }
}

export function GET(req: Request): Response {
  if (action(req) !== 'session') return json({ error: 'Não encontrado.' }, 404);
  const user = readToken(req.headers.get('authorization'));
  return user ? json({ user }) : json({ error: 'Sessão inválida.' }, 401);
}
