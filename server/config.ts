import fs from 'node:fs';
import path from 'node:path';

// Lê .env.server (variáveis do servidor; nunca vão para o navegador).
const envFile = path.resolve(process.cwd(), '.env.server');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

/** Configuração do servidor do painel (BFF), lida do .env do servidor. */
export const config = {
  port: Number(process.env.PORT ?? 8787),
  /** Token que a umClique envia no header Authorization do webhook split (custom_headers). */
  splitToken: process.env.WEBHOOK_SPLIT_TOKEN ?? '',
  /** Login único da equipe. */
  panelUsername: process.env.PANEL_USERNAME ?? '',
  panelPassword: process.env.PANEL_PASSWORD ?? '',
  /** URL pública deste servidor (para exibir a target_url do split em Configurações). */
  publicUrl: (process.env.PUBLIC_URL ?? '').replace(/\/$/, ''),
  dataDir: process.env.DATA_DIR ?? path.resolve(process.cwd(), 'server-data'),
  /** Tamanho máximo do corpo aceito no webhook. */
  maxBodyBytes: 2 * 1024 * 1024,
};
