/** Dígito verificador de CPF e CNPJ: os pesos vão da direita para a esquerda. */
function digito(nums: string, maiorPeso: number): number {
  let soma = 0;
  for (let i = 0; i < nums.length; i++) soma += Number(nums[nums.length - 1 - i]) * (2 + (i % (maiorPeso - 1)));
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

function confereDigitos(n: string, tamanho: number, maiorPeso: number): boolean {
  if (n.length !== tamanho || /^(\d)\1*$/.test(n)) return false;
  const base = n.slice(0, -2);
  const d1 = digito(base, maiorPeso);
  return n === `${base}${d1}${digito(`${base}${d1}`, maiorPeso)}`;
}

/** O que há de errado com a chave Pix, ou null se ela parece certa. */
export function erroNaChavePix(tipo: string, chave: string): string | null {
  const n = chave.replace(/\D/g, '');
  if (!chave.trim()) return 'Falta a chave Pix.';
  if (tipo === 'CPF' && !confereDigitos(n, 11, 11)) return 'Este CPF não existe. Confira os números.';
  if (tipo === 'CNPJ' && !confereDigitos(n, 14, 9)) return 'Este CNPJ não existe. Confira os números.';
  // Igual ao servidor: o zero da operadora e o 55 do país não contam.
  if (tipo === 'TELEFONE' && !/^(55)?\d{10,11}$/.test(n.replace(/^0+/, ''))) return 'Confira o DDD e o número da chave Pix.';
  return null;
}
