# Central de Atendimento: pedidos à API da umClique

Comparação com a API pública documentada em https://connect.umcliquedigital.com/docs/api (v1.0.0, dezembro de 2026).

O que já existe e será usado como está:

- `GET /public-conversations/pending?last_from=cliente`: quem aguarda resposta, com contato, canal, atendente, mensagens e `checked_at` (horário do servidor).
- `GET /public-conversations`: demais conversas ativas.
- `GET /public-channels`: nome dos números de atendimento.
- `GET /public-agents`: atendentes.
- `GET /public-kanban-stages` e o `kanban_stage` de cada conversa: coluna **Etapa do Kanban** da fila.
- Webhook `kanban.stage_changed` (`public-event-subscriptions`): atualiza a etapa em tempo real.
- `POST /public-conversations-assign`: trocar atendente.

## O que pedimos à umClique

| # | Pedido | Situação atual na API |
|---|---|---|
| 1 | Eventos em tempo real | O webhook só tem `kanban.stage_changed` |
| 2 | Campo `waiting_since` nas conversas | Só existe `last_client_message_at` (última mensagem do cliente) |
| 3 | Plano do cliente, cruzando e-mail e telefone | Não existe |
| 4 | Atendentes online | `public-agents` só traz `is_active` (cadastro ativo) |
| 5 | Histórico e métricas | Não existe |

### 1. Eventos em tempo real

Precisamos saber na hora quando algo muda numa conversa, sem consultar a API sem parar
(o limite é de 60 requisições por minuto por chave).

**Eventos:**

| Evento | Quando |
|---|---|
| `message.received` | o cliente enviou mensagem |
| `message.sent` | a equipe respondeu (pelo Chat, automação ou API) |
| `conversation.assigned` | a conversa trocou de atendente ou voltou para a fila |
| `conversation.resolved` | a conversa foi finalizada ou arquivada |
| `conversation.reopened` | uma conversa finalizada foi reaberta |

**Entrega:** pelo cadastro que já existe em `POST /public-event-subscriptions`, com o mesmo formato de assinatura
(`X-UmClique-Signature`) e `X-UmClique-Delivery-Id`. Se possível, também um canal de Supabase Realtime por empresa.

**Corpo sugerido:**

```json
{
  "id": "evt_...",
  "event": "message.received",
  "occurred_at": "2026-12-11T12:00:00Z",
  "conversation_id": "c1d2...",
  "channel": { "id": "ch1...", "name": "Suporte 01" },
  "contact": { "id": "a1...", "name": "Fulano", "phone": "5527999993886", "email": "fulano@exemplo.com" },
  "assigned_agent": { "id": "ag1...", "name": "Bia" },
  "message": { "id": "m1...", "content": "Oi, preciso de ajuda", "message_type": "text", "is_from_me": false },
  "waiting_since": "2026-12-11T11:52:00Z"
}
```

`occurred_at` deve ser o horário do servidor.

### 2. Campo `waiting_since` nas conversas

A fila conta a espera **a partir da primeira mensagem do cliente ainda sem resposta**.

> O cliente escreve às 9h e às 9h08. Às 9h15 a fila deve mostrar **15 minutos**.
> Com `last_client_message_at` (9h08), mostraria **7 minutos**.

**Pedido:** incluir `waiting_since` em `GET /public-conversations/pending`, em `GET /public-conversations`
e nos eventos do item 1. É o horário da primeira mensagem do cliente depois da última mensagem da empresa,
ou `null` quando a empresa falou por último.

### 3. Plano do cliente, cruzando e-mail e telefone

Quem conversa com o suporte é cliente da umClique. Queremos mostrar o plano dele na fila
(ex.: "Intermediário · R$ 238/mês"), cruzando o **telefone** da conversa e o **e-mail** do contato
com a assinatura.

**Pedido:**

| Método | Rota | Uso |
|---|---|---|
| GET | `/public-customers/plan?phone=5527999993886&email=fulano@exemplo.com` | um cliente |
| POST | `/public-customers/plan/lookup` | vários de uma vez: `{ "customers": [{ "phone": "...", "email": "..." }] }` (até 50) |

**Resposta sugerida:**

```json
{
  "success": true,
  "matched_by": "phone",
  "customer": { "company_name": "Loja X", "email": "fulano@exemplo.com", "phone": "5527999993886" },
  "plan": { "name": "Intermediário", "price": 238, "billing_cycle": "mensal", "status": "active" }
}
```

- `matched_by`: `phone`, `email` ou `null` (não encontrado).
- `billing_cycle`: `mensal`, `semestral` ou `anual`.
- `status`: `active`, `trial`, `past_due` ou `canceled`.
- `price`: valor mensal cobrado.

Melhor ainda: incluir `plan` direto em cada conversa do `pending`. Pedimos também `contact.email` nas conversas,
para o cruzamento por e-mail.

### 4. Atendentes online

**Pedido:** em `GET /public-agents`, acrescentar:

- `online`: se o atendente está conectado agora;
- `last_seen_at`: última atividade.

E o evento `agent.presence_changed` (entrou/saiu), no mesmo formato do item 1.

### 5. Histórico e métricas

Para o gráfico de chamados por status (da última hora até 30 dias), a variação dos cards e os números do dia.

| Método | Rota | Resposta |
|---|---|---|
| GET | `/public-support/metrics/history?from=&to=&bucket=5m\|1h\|1d` | `[{ "t": "...", "waiting_reply": 12, "in_service": 8 }]`: conversas aguardando resposta e em atendimento em cada intervalo |
| GET | `/public-support/metrics/summary?date=2026-12-11` | `{ "resolved_count": 42, "avg_handle_minutes": 18, "avg_first_response_minutes": 6, "avg_wait_minutes": 9, "max_wait_minutes": 51 }` |

Definições a combinar com o time:

- **Finalizado no dia:** conversa resolvida ou arquivada naquele dia.
- **Tempo médio de atendimento:** do início do atendimento até a finalização.

## O que nós criamos no backend do painel (não é pedido à umClique)

- **Login único da equipe:** um usuário e uma senha compartilhados para entrar no painel.
  As credenciais e a chave `umk_` ficam no nosso backend, nunca no navegador.
- **Status próprio do painel:** em atendimento, aguardando desenvolvimento, finalizado. Não altera a etapa do CRM.
- **Pareamento das TVs:** código, QR, aprovação no celular com o login da equipe, lista, revogação e sinal de acesso.
- **Recebimento dos webhooks do item 1** e repasse em tempo real para as telas.
