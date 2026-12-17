/**
 * Telefone já mascarado pela API umClique (ex.: "55279***3886"): tira o 55 do país
 * e formata como (27) 9•••-3886. Devolve null quando o número não vem mascarado.
 */
function formatApiMasked(raw: string): string | null {
  if (!raw.includes('*')) return null;
  const s = raw.replace(/[^\d*]/g, '').replace(/^55(?=\d{2})/, '');
  const ddd = s.slice(0, 2);
  const rest = s.slice(2).replace(/\*+/g, '•••');
  return `(${ddd}) ${rest.slice(0, -4)}-${rest.slice(-4)}`;
}

/** (27) 99999-3886 — uso exclusivo do Kanban. */
export function formatPhone(digits: string): string {
  const masked = formatApiMasked(digits);
  if (masked) return masked;
  const d = digits.replace(/\D/g, '');
  if (d.length < 10) return d;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const head = rest.slice(0, rest.length - 4);
  return `(${ddd}) ${head}-${rest.slice(-4)}`;
}

/** (27) 9••••-3886 — mostra só DDD, primeiro dígito e os quatro últimos. Usado na TV. */
export function maskPhone(digits: string): string {
  const masked = formatApiMasked(digits);
  if (masked) return masked;
  const d = digits.replace(/\D/g, '');
  if (d.length < 10) return '••••';
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const hidden = '•'.repeat(Math.max(rest.length - 5, 0));
  return `(${ddd}) ${rest[0]}${hidden}-${rest.slice(-4)}`;
}
