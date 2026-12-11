# Central de Atendimento umClique

Painel web para monitorar a equipe de suporte em tempo real.
React + TypeScript + Vite + Tailwind CSS.

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # regras da fila (inclui o exemplo 9h / 9h08 / 9h15 / 9h20 / 9h40 / 9h50)
npm run build
```

Por padrão roda com **dados simulados** (`VITE_REALTIME_PROVIDER=mock`): 36 chamados ativos + finalizados,
30 dias de histórico e um simulador que gera aberturas, mensagens, respostas, trocas de status,
encaminhamentos ao desenvolvimento e finalizações a cada poucos segundos.
Para testar a queda de conexão, use “Offline” nas ferramentas do navegador.

## Páginas

| URL | Página |
| --- | --- |
| `/visao-geral` | Cards por status com variação, gráfico (Recharts) com filtros de período e métricas |
| `/atendimento` | Kanban com busca por nome ou telefone, filtros, ordenação por espera, detalhes e arrastar (Dnd Kit) |
| `/fila` | Fila de atendimento para TV dentro do painel (`?tv=1` simula uma TV) |
| `/configuracoes` | Exibição, Fila, Alertas, Integrações e Dispositivos |
| `/tv` | Quiosque da TV pareada: só leitura, só a fila, sem menu |
| `/parear` | Aprovação da TV no celular, com o login da equipe |

## Servidor do painel e webhook da umClique

O servidor (`server/`) recebe o **webhook split** da umClique, aplica o filtro e guarda o login da equipe.
Nenhuma chave ou senha vai para o navegador.

```bash
cp .env.server.example .env.server   # preencha PUBLIC_URL, WEBHOOK_SPLIT_TOKEN, PANEL_USERNAME, PANEL_PASSWORD
npm run dev:server                   # http://localhost:8787 (o Vite repassa /api para ele)
```

Para usar o servidor no painel, troque `VITE_REALTIME_PROVIDER=mock` no `.env`.

**Cadastro na umClique:** um split por canal de suporte.

```bash
curl -X POST https://api.umcliquedigital.com/functions/v1/public-create-webhook-split \
  -H "X-API-Key: umk_..." -H "Content-Type: application/json" \
  -d '{ "channel_id": "<id>", "target_url": "<PUBLIC_URL>/webhooks/split?channel_id=<id>",
        "name": "Central de Atendimento",
        "custom_headers": { "Authorization": "Bearer <WEBHOOK_SPLIT_TOKEN>" } }'
```

**O que o endpoint faz** (`POST /webhooks/split`):

- recusa com 401 sem o token certo (comparação em tempo constante);
- lê o formato da Meta (`messages[]` = cliente escreveu, `statuses[]` com `sent` = equipe respondeu) e da Uazapi (`fromMe`);
- aplica o filtro configurado em **Configurações › Integrações**: canais, eventos, grupos, tipos de mensagem,
  telefones ignorados e prévia do texto;
- descarta duplicados;
- responde sempre 200 a payload válido, para o split não se desligar;
- nunca grava o corpo em log.

A tela mostra os últimos 100 eventos só com metadados (telefone mascarado) e se cada um foi aceito ou descartado, com o motivo.

## Acesso

Login único da equipe: **um usuário e uma senha compartilhados** para entrar no painel. O backend valida as
credenciais e devolve uma sessão. **Uma vez conectado, o acesso se mantém** até clicar em **Sair**, no rodapé do menu.
A TV não usa o login: ela entra pelo pareamento (`/tv`), aprovado no celular com o mesmo login (`/parear`).
No modo simulado: usuário `suporte`, senha `umclique`.

## Estrutura

```
src/
  assets/       logotipo
  components/   layout · dashboard · kanban · queue · settings · ui
  pages/        Dashboard · Atendimento · FilaTV · Configuracoes · Parear
  hooks/        tempo real, relógio do servidor, Wake Lock, tela cheia, inatividade, alertas
  services/     api (Axios), serverClock, ticketsService, pairingService, realtime/
  stores/       Zustand: chamados, configurações (persistidas), interface
  types/        contratos (Ticket, TicketEvent…)
  mocks/        dados simulados
  utils/        regras puras: applyEvent (fila), waitTime (espera/termômetro), phone, períodos
```

## Regras da fila

Implementadas em `src/utils/applyEvent.ts` e `src/utils/waitTime.ts` (testadas em `queueRules.test.ts`):

- Um chamado aguarda resposta quando a última mensagem é do lead (`waitingSince` preenchido).
- A contagem começa na primeira mensagem pendente e é preservada se o lead mandar outras.
- A resposta da equipe tira o chamado da fila e zera a contagem; nova mensagem do lead reinicia a contagem.
- A espera usa sempre o horário do servidor (`serverClock`), nunca o relógio da TV.
- Fora do expediente: pausar a contagem ou contar normalmente (Configurações).
- O status do painel nunca altera a etapa do chamado no CRM da umClique.

## Integração com o backend

Troque `VITE_REALTIME_PROVIDER` no `.env` (veja `.env.example`):

- `supabase`: escuta broadcast `ticket_event` e inserts na tabela `support_events`.
- `reverb`: WebSocket do Laravel Reverb (protocolo Pusher), evento no canal `VITE_REVERB_CHANNEL`.

Cada evento segue o formato `TicketEvent` de `src/types/index.ts`
(`id`, `type`, `ticketId`, `serverTime`, `payload`). `snake_case` também é aceito.
Endpoints REST esperados (`VITE_API_URL`):

| Método | Rota | Uso |
| --- | --- | --- |
| POST | `/auth/login` · `/auth/logout` | login da equipe `{ username, password }` → `{ token }` (sessão sem expiração; o servidor pode revogar) |
| GET | `/time` | `{ serverTime }`: sincroniza o relógio |
| GET | `/support/snapshot` | estado atual (chamados, atendentes, histórico); recarregado ao reconectar |
| POST | `/support/tickets/:id/events` | ações do painel (mover, trocar atendente, encaminhar, finalizar) |
| POST | `/devices/pairing` · GET `/devices/pairing/:code` | pareamento da TV |
| POST | `/devices/pairing/:code/approve` | aprovação (exige a sessão do login da equipe) |
| GET | `/devices` · DELETE `/devices/:id` · POST `/devices/heartbeat` | dispositivos pareados |

## Pontos a confirmar (fáceis de ajustar)

- **Atendentes online:** simulado até a API da umClique fornecer o dado (`agents[].online` do snapshot).
- **Coluna “Em atendimento agora”:** hoje o chamado vai para ela quando a equipe responde.
  Ajuste em `STATUS_AFTER_TEAM_REPLY` (`src/utils/constants.ts`).
- **Fonte de tempo real:** Supabase, Laravel Reverb ou fila de mensagens (RabbitMQ via gateway WebSocket):
  basta implementar `RealtimeAdapter` em `src/services/realtime/`.
