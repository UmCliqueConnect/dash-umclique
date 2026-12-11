/** (27) 99999-3886 — uso exclusivo do Kanban. */
export function formatPhone(digits: string): string {
  const d = digits.replace(/\D/g, '');
  if (d.length < 10) return d;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const head = rest.slice(0, rest.length - 4);
  return `(${ddd}) ${head}-${rest.slice(-4)}`;
}

/** (27) 9••••-3886 — mostra só DDD, primeiro dígito e os quatro últimos. Usado na TV. */
export function maskPhone(digits: string): string {
  const d = digits.replace(/\D/g, '');
  if (d.length < 10) return '••••';
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const hidden = '•'.repeat(Math.max(rest.length - 5, 0));
  return `(${ddd}) ${rest[0]}${hidden}-${rest.slice(-4)}`;
}
