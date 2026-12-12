export const READ_ONLY_VIEWER_MESSAGE =
  "Conta apenas para visualização: não é permitido criar, editar ou excluir dados neste perfil.";

export const VIEWER_DEMO_PASSWORD = "visualizador";

export const VIEWER_PROFILE_KEYS = [
  "prefeito",
  "secretaria",
  "engenheiro",
] as const;

export type ViewerProfileKey = (typeof VIEWER_PROFILE_KEYS)[number];

export interface ViewerProfileConfig {
  key: ViewerProfileKey;
  label: string;
  roleBadge: string;
  description: string;
  email: string;
  targetHref: string;
}

export const VIEWER_PROFILES: Record<ViewerProfileKey, ViewerProfileConfig> = {
  prefeito: {
    key: "prefeito",
    label: "Painel do Prefeito",
    roleBadge: "Gestão Executiva",
    description:
      "Indicadores consolidados, investimentos por eixo estratégico e alertas de prazo das 31 obras.",
    email: "demo.prefeito@goiana.pe.gov.br",
    targetHref: "/area-do-prefeito",
  },
  secretaria: {
    key: "secretaria",
    label: "Área da Secretaria",
    roleBadge: "Secretaria Municipal",
    description:
      "Carteira setorial da SEDUO, ficha detalhada das obras, medições e estrutura do formulário.",
    email: "demo.secretaria@goiana.pe.gov.br",
    targetHref: "/area-do-servidor",
  },
  engenheiro: {
    key: "engenheiro",
    label: "Área do Engenheiro",
    roleBadge: "Fiscalização de Campo",
    description:
      "Obras sob fiscalização e tela mobile/desktop de Registro de Campo com checklist de etapas.",
    email: "demo.engenheiro@goiana.pe.gov.br",
    targetHref: "/area-do-engenheiro",
  },
};

/**
 * Valida estritamente se uma chave de perfil corresponde a um dos 3 logins
 * exclusivos de visualização (rejeitando "admin" ou qualquer outro valor).
 */
export function parseViewerProfileKey(
  raw?: string | null,
): ViewerProfileKey | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === "prefeito" ||
    normalized === "secretaria" ||
    normalized === "engenheiro"
  ) {
    return normalized;
  }
  return null;
}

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
