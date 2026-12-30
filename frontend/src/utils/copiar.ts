/** Copia para a área de transferência. Navegador de dentro de aplicativo às vezes só aceita o jeito antigo. */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    /* sem permissão ou sem a API: tenta o jeito antigo */
  }
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.readOnly = true;
  campo.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.append(campo);
  campo.select();
  campo.setSelectionRange(0, texto.length);
  try {
    return document.execCommand?.('copy') ?? false;
  } catch {
    return false;
  } finally {
    campo.remove();
  }
}
