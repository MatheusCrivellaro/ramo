export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,29}$/;

/** "Café da Praça" vira "cafe-da-praca". */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 30)
    .replace(/^-|-$/g, '');
}
