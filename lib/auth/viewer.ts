export const READ_ONLY_VIEWER_MESSAGE =
  "Conta apenas para visualização: não é permitido criar, editar ou excluir dados neste perfil.";

/**
 * Contas reservadas para visitantes/banca avaliadora (somente leitura).
 * Qualquer e-mail iniciado por "demo." ou "visualizador." pode navegar pelas telas,
 * mas tem botões de escrita ocultos/desabilitados na UI e bloqueados na API (403).
 */
export function isReadOnlyViewerEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return normalized.startsWith("demo.") || normalized.startsWith("visualizador.");
}
