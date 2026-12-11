import http from 'node:http';
import { config } from './config';
import { bearer, isValidSession, login, logout, safeEqual } from './auth';
import { sanitizeFilter, MESSAGE_TYPES } from './webhook/filter';
import { filterStore, getKnownChannels, getRecent, handleSplit, onAccepted } from './webhook/receiver';

/**
 * Servidor do painel (BFF).
 *   POST /webhooks/split          webhook split da umClique (Authorization: Bearer WEBHOOK_SPLIT_TOKEN)
 *   POST /api/auth/login|logout   login único da equipe
 *   GET  /api/webhook-filter      filtro + URL do webhook
 *   PUT  /api/webhook-filter      salva o filtro
 *   GET  /api/webhook-filter/recent  últimos eventos (metadados) e contadores
 *   GET  /api/stream              SSE com os eventos aceitos
 *   GET  /health
 */
function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > config.maxBodyBytes) {
        reject(Object.assign(new Error('payload grande demais'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve(null);
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('JSON inválido'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const route = `${req.method} ${url.pathname.replace(/\/$/, '') || '/'}`;

  try {
    if (route === 'GET /health') return send(res, 200, { ok: true });

    // ---- Webhook split (chamado pela umClique) ----
    if (route === 'POST /webhooks/split') {
      const token = bearer(req.headers.authorization);
      if (!config.splitToken || !token || !safeEqual(token, config.splitToken)) return send(res, 401, { ok: false });
      const channelId = url.searchParams.get('channel_id') ?? (req.headers['x-channel-id'] as string | undefined) ?? null;
      const body = await readBody(req);
      const result = handleSplit(body, channelId);
      // Sempre 200 para payload válido, mesmo descartado: o split desliga após 5 falhas seguidas.
      return send(res, 200, { ok: true, ...result });
    }

    // ---- Login único ----
    if (route === 'POST /api/auth/login') {
      const body = (await readBody(req)) as { username?: string; password?: string } | null;
      const token = login(String(body?.username ?? ''), String(body?.password ?? ''));
      return token ? send(res, 200, { token }) : send(res, 401, { ok: false });
    }

    // Daqui em diante, só com sessão (o SSE aceita ?token= porque EventSource não envia header).
    const token = bearer(req.headers.authorization) ?? url.searchParams.get('token');
    if (url.pathname.startsWith('/api/') && !isValidSession(token)) return send(res, 401, { ok: false });

    if (route === 'POST /api/auth/logout') {
      logout(token);
      return send(res, 200, { ok: true });
    }

    if (route === 'GET /api/webhook-filter') {
      return send(res, 200, {
        filter: filterStore.get(),
        messageTypes: MESSAGE_TYPES,
        webhookUrl: config.publicUrl ? `${config.publicUrl}/webhooks/split` : null,
        tokenConfigured: !!config.splitToken,
        knownChannels: getKnownChannels(),
      });
    }
    if (route === 'PUT /api/webhook-filter') {
      const filter = sanitizeFilter(await readBody(req));
      filterStore.set(filter);
      return send(res, 200, { filter });
    }
    if (route === 'GET /api/webhook-filter/recent') return send(res, 200, getRecent());

    if (route === 'GET /api/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(': conectado\n\n');
      const off = onAccepted((e) => res.write(`event: message\ndata: ${JSON.stringify(e)}\n\n`));
      const ping = setInterval(() => res.write(`event: ping\ndata: ${JSON.stringify({ serverTime: new Date().toISOString() })}\n\n`), 25_000);
      req.on('close', () => {
        off();
        clearInterval(ping);
      });
      return;
    }

    send(res, 404, { ok: false });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 500;
    // Só a mensagem do erro: nunca o corpo da requisição.
    console.error(`[${new Date().toISOString()}] ${route} → ${status}: ${(err as Error).message}`);
    if (!res.headersSent) send(res, status, { ok: false });
  }
});

server.listen(config.port, () => {
  console.log(`Servidor do painel em http://localhost:${config.port}`);
  if (!config.splitToken) console.warn('WEBHOOK_SPLIT_TOKEN não definido: o webhook recusará todas as chamadas.');
  if (!config.panelUsername || !config.panelPassword) console.warn('PANEL_USERNAME/PANEL_PASSWORD não definidos: o login ficará bloqueado.');
});
