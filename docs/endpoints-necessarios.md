# Central de Atendimento: integração com a API da umClique

Base: API pública v1.0.0 (https://connect.umcliquedigital.com/docs/api), `https://api.umcliquedigital.com/functions/v1`.
Todas as chamadas partem do **backend do painel** (BFF), que guarda a `X-API-Key` (`umk_`). Nenhuma chave vai para o navegador.

## Arquitetura

```
Meta / Uazapi ──► Connect (umClique) ──webhook split (bruto, por canal)──► BFF /webhooks/split ─┐
                      │                                                                          │
                      ├──event subscription (kanban.stage_changed, HMAC)──► BFF /webhooks/events ┤
                      │                                                                          ├─► estado em memória/DB ─► SSE/WebSocket ─► painel e TVs
                      └◄── polling de reconciliação (GET pending/conversations, 30–60 s) ── BFF ─┘
```

- **Webhook split:** latência baixa para mensagem recebida e mensagem enviada.
- **Polling de reconciliação:** fonte da verdade (`conversation_id`, atendente, arquivamento) e correção de eventos perdidos.
  Com uma chamada por ciclo, fica em ~2 req/min, bem abaixo de 60 req/min.

## Endpoints existentes que o BFF consome

| Endpoint | Uso | Campos usados |
|---|---|---|
| `GET /public-conversations/pending?last_from=cliente&include_messages=20&since=<checked_at>` | Fila e coluna "Aguardando resposta" (delta via `since`) | `conversation_id`, `contact{id,name,phone}`, `channel{id,name}`, `assigned_agent`, `kanban_stage`, `messages[]`, `last_message_from`, `checked_at` |
| `GET /public-conversations?status=active&include_last_from=true&include_stage=true&limit=200` | Demais conversas ativas (Kanban) | idem + `last_client_message_at` |
| `GET /public-conversations/messages?conversation_id=` | Detalhe do chamado (sob demanda) | `messages[]` |
| `GET /public-channels` | Nome do número (coluna Canal) e `channel_id` para criar os splits | `id`, `name`, `provider`, `status` |
| `GET /public-agents?active=true` | Filtros e troca de atendente | `id`, `name` |
| `GET /public-kanban-stages` | Coluna Etapa do Kanban | `stages[]{id,name,color}` (`pipeline_mode=basic`) |
| `POST /public-conversations-assign` | Troca de atendente pelo painel | — |
| `POST /public-create-webhook-split` (1 por canal) | Eventos de mensagem em tempo real (item 1) | — |
| `POST /public-event-subscriptions` (`events: ["kanban.stage_changed"]`) | Etapa em tempo real | corpo assinado com `X-UmClique-Signature` |

Relógio: a espera é calculada com o `checked_at` (horário do servidor), nunca com o relógio do cliente.

---

## Pedidos ao time da umClique

| # | Pedido | Tipo | Status |
|---|---|---|---|
| 1 | Webhook split dos canais de suporte para o BFF | Configuração + revisão de segurança | Validar com Pablo |
| 2 | Campo `waiting_since` | Campo novo em endpoint existente | OK |
| 3 | Plano do cliente por telefone/e-mail | Endpoint novo | OK |
| 4 | ~~Atendentes online~~ | — | **Descartado** (presença não é confiável) |
| 5 | Timestamps do ciclo de vida da conversa | Campos novos em endpoint existente | A explicar (abaixo) |

### 1. Eventos de mensagem via webhook split

**Proposta:** usar o mecanismo que já atende o Chat. Criar 1 split por canal de suporte apontando para o BFF:

```http
POST /functions/v1/public-create-webhook-split
{ "channel_id": "<id>", "target_url": "https://<bff>/webhooks/split",
  "name": "Central de Atendimento",
  "custom_headers": { "Authorization": "Bearer <segredo-compartilhado>" } }
```

**O que o BFF extrai do payload bruto:**

| Evento do painel | Meta Cloud API | Uazapi (QR Code) |
|---|---|---|
| Cliente escreveu (`message.received`) | `entry[].changes[].value.messages[]` | mensagem com `fromMe=false` |
| Equipe respondeu (`message.sent`) | `value.statuses[]` com `status=sent` (`recipient_id` = cliente) | mensagem com `fromMe=true` |

Correlação com a conversa: `channel_id` do split + telefone do cliente → `conversation_id` (mapa mantido pelo polling).
Atribuição, arquivamento e reabertura **não** vêm do split: o polling de reconciliação cobre esses casos.

**Pontos de segurança para validar com o Pablo:**

- O split entrega **todas as mensagens do canal**, com conteúdo (dados pessoais). Restringir aos canais de suporte.
- O split não tem assinatura HMAC (diferente do event subscription). A autenticação seria pelo `custom_headers.Authorization`
  (segredo forte, rotacionável via PATCH), com HTTPS obrigatório e validação constant-time no BFF.
- O BFF não persiste o conteúdo das mensagens além do necessário (prévia da última mensagem e timestamps).
  Os payloads não vão para log.
- Alternativa, se o split for vetado: event subscriptions com `message.received`/`message.sent` (payload mínimo, assinado).
  Sem nenhum dos dois, o painel funciona só com polling (atraso de 30–60 s).

### 2. `waiting_since` (OK)

Em `GET /public-conversations/pending` e `GET /public-conversations` (com `include_last_from=true`):

```
waiting_since = timestamp da 1ª mensagem do cliente após a última mensagem da empresa
              = null se last_message_from = "empresa"
```

Motivo: a regra da fila conta a espera desde a primeira mensagem pendente. `last_client_message_at` é a última.
Exemplo: cliente escreve às 09:00 e às 09:08 → às 09:15 a espera é de 15 min (com o campo atual daria 7 min).
Até o campo existir, o BFF deriva o valor de `messages[]` (`include_messages=20`), o que falha se houver mais de 20 mensagens
seguidas do cliente.

### 3. Plano do cliente (OK)

```http
POST /functions/v1/public-customers/plan/lookup
{ "customers": [ { "phone": "5527999993886", "email": "fulano@exemplo.com" } ] }   // até 50 por chamada
```

```json
{ "success": true, "results": [ {
    "phone": "5527999993886", "email": "fulano@exemplo.com",
    "matched_by": "phone",
    "plan": { "name": "Intermediário", "price": 238, "billing_cycle": "mensal", "status": "active" }
} ] }
```

- Ordem do match: telefone normalizado (E.164, com e sem o 9º dígito), depois e-mail. Sem match: `matched_by: null`, `plan: null`.
- `price`: valor mensal efetivo. `billing_cycle`: `mensal` | `semestral` | `anual`. `status`: `active` | `trial` | `past_due` | `canceled`.
- Também pedimos `contact.email` em `pending` e `conversations`, para o cruzamento por e-mail.
- O BFF faz cache por contato (TTL de ~1 h).

### 4. Atendentes online: descartado

Presença não é confiável. O painel mostra só os atendentes ativos (`public-agents?active=true`).

### 5. Timestamps do ciclo de vida da conversa

**Para quê:** dois números da Visão geral, **finalizados hoje** e **tempo médio de atendimento (TMA)**.
O gráfico histórico **não** depende da umClique: o BFF grava a cada minuto a contagem por status (a partir do estado que já tem).

**O que falta:** hoje `GET /public-conversations` não informa **quando** a conversa foi finalizada nem quando o atendimento começou.

**Pedido:** acrescentar em cada item de `GET /public-conversations` (inclusive com `status=archived`):

| Campo | Definição |
|---|---|
| `created_at` | abertura da conversa (ou reabertura, se o ciclo reinicia) |
| `first_response_at` | 1ª mensagem da empresa após a 1ª mensagem do cliente no ciclo |
| `archived_at` | quando foi arquivada/finalizada (`null` se ativa) |

E o filtro `archived_since=<ISO>` em `status=archived`, para buscar só as finalizadas do dia.

Cálculo no BFF:

```
finalizados_hoje = count(archived_at >= 00:00 de hoje, America/Sao_Paulo)
TMA              = avg(archived_at - created_at) das finalizadas hoje
1ª resposta      = avg(first_response_at - created_at)   // opcional
```

Se "finalizada" na umClique não for "arquivada", precisamos saber qual evento marca o fim do atendimento.

---

## Implementado no BFF (não é pedido à umClique)

- **Login único da equipe:** `POST /auth/login` → token de sessão sem expiração (revogável no servidor).
- **Status próprio do painel:** em atendimento, aguardando desenvolvimento, finalizado. Não altera a etapa do CRM.
- **Receptores de webhook:** `/webhooks/split` (token em header) e `/webhooks/events` (HMAC `X-UmClique-Signature`,
  janela de 5 min, idempotência por `X-UmClique-Delivery-Id`).
- **Tempo real para o front:** SSE/WebSocket.
- **Histórico do gráfico:** snapshot por minuto.
- **Pareamento das TVs:** token read-only, escopo `fila-tv`.
