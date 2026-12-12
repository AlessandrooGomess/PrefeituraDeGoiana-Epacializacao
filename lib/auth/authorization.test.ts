import { beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  usuarioFindUnique: vi.fn(),
}));

vi.mock("@/auth", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    usuario: {
      findUnique: mocks.usuarioFindUnique,
    },
  },
}));

import {
  canAccessSecretaria,
  isReadOnlyViewerEmail,
  READ_ONLY_VIEWER_MESSAGE,
  requireUser,
} from "./authorization";
import { parseViewerProfileKey } from "./viewer";

describe("requireUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retorna 401 sem sessão", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await requireUser();

    expect(result.response?.status).toBe(401);
  });

  it("retorna 403 para papel não autorizado", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "usuario-1",
        role: Role.CIDADAO,
        secretariaId: null,
      },
    });

    const result = await requireUser([Role.GESTAO]);

    expect(result.response?.status).toBe(403);
  });

  it("retorna o usuário para papel autorizado", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "usuario-1",
        role: Role.GESTAO,
        secretariaId: null,
      },
    });
    mocks.usuarioFindUnique.mockResolvedValue({
      id: "usuario-1",
      role: Role.GESTAO,
      secretariaId: null,
      ativo: true,
    });

    const result = await requireUser([Role.GESTAO]);

    expect(result.user).toEqual({
      id: "usuario-1",
      role: Role.GESTAO,
      secretariaId: null,
    });
  });

  it("rejeita usuário desativado mesmo com sessão válida", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "usuario-1",
        role: Role.GESTAO,
        secretariaId: null,
      },
    });
    mocks.usuarioFindUnique.mockResolvedValue({
      id: "usuario-1",
      role: Role.GESTAO,
      secretariaId: null,
      ativo: false,
    });

    const result = await requireUser([Role.GESTAO]);

    expect(result.response?.status).toBe(401);
  });

  it("usa o papel e a secretaria atuais do banco", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "usuario-1",
        role: Role.GESTAO,
        secretariaId: null,
      },
    });
    mocks.usuarioFindUnique.mockResolvedValue({
      id: "usuario-1",
      role: Role.ADM_SECRETARIA,
      secretariaId: "secretaria-1",
      ativo: true,
    });

    const result = await requireUser([Role.GESTAO, Role.ADM_SECRETARIA]);

    expect(result.user).toEqual({
      id: "usuario-1",
      role: Role.ADM_SECRETARIA,
      secretariaId: "secretaria-1",
    });
  });

  it("revoga acesso quando o papel atual não é permitido", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "usuario-1",
        role: Role.GESTAO,
        secretariaId: null,
      },
    });
    mocks.usuarioFindUnique.mockResolvedValue({
      id: "usuario-1",
      role: Role.CIDADAO,
      secretariaId: null,
      ativo: true,
    });

    const result = await requireUser([Role.GESTAO]);

    expect(result.response?.status).toBe(403);
  });

  it("bloqueia escrita (403) para contas exclusivas de visualização na sessão", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "demo-eng-1",
        email: "demo.engenheiro@goiana.pe.gov.br",
        role: Role.ENGENHEIRO,
        secretariaId: "sec-1",
      },
    });

    const result = await requireUser([Role.ENGENHEIRO]);
    const payload = await result.response?.json();

    expect(result.response?.status).toBe(403);
    expect(payload?.message).toBe(READ_ONLY_VIEWER_MESSAGE);
    expect(mocks.usuarioFindUnique).not.toHaveBeenCalled();
  });

  it("bloqueia escrita (403) caso o e-mail no banco seja de visualização", async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: "demo-sec-1",
        role: Role.ADM_SECRETARIA,
        secretariaId: "sec-1",
      },
    });
    mocks.usuarioFindUnique.mockResolvedValue({
      id: "demo-sec-1",
      email: "demo.secretaria@goiana.pe.gov.br",
      role: Role.ADM_SECRETARIA,
      secretariaId: "sec-1",
      ativo: true,
    });

    const result = await requireUser([Role.ADM_SECRETARIA]);

    expect(result.response?.status).toBe(403);
  });
});

describe("isReadOnlyViewerEmail", () => {
  it("identifica apenas e-mails reservados para visualização", () => {
    expect(isReadOnlyViewerEmail("demo.prefeito@goiana.pe.gov.br")).toBe(true);
    expect(isReadOnlyViewerEmail("DEMO.ENGENHEIRO@goiana.pe.gov.br")).toBe(true);
    expect(isReadOnlyViewerEmail("visualizador.sec@goiana.pe.gov.br")).toBe(true);
    expect(isReadOnlyViewerEmail("gestor.seduo@goiana.pe.gov.br")).toBe(false);
    expect(isReadOnlyViewerEmail("admin@goiana.pe.gov.br")).toBe(false);
    expect(isReadOnlyViewerEmail(null)).toBe(false);
  });
});

describe("parseViewerProfileKey", () => {
  it("aceita exclusivamente os 3 perfis de visualização e rejeita admin ou valores arbitrários", () => {
    expect(parseViewerProfileKey("prefeito")).toBe("prefeito");
    expect(parseViewerProfileKey("SECRETARIA")).toBe("secretaria");
    expect(parseViewerProfileKey(" engenheiro ")).toBe("engenheiro");
    expect(parseViewerProfileKey("admin")).toBeNull();
    expect(parseViewerProfileKey("super_admin")).toBeNull();
    expect(parseViewerProfileKey("admin@goiana.pe.gov.br")).toBeNull();
    expect(parseViewerProfileKey("")).toBeNull();
    expect(parseViewerProfileKey(null)).toBeNull();
  });
});

describe("canAccessSecretaria", () => {
  it("permite super administrador em qualquer secretaria e bloqueia gestão (prefeito)", () => {
    expect(
      canAccessSecretaria(
        { id: "1", role: Role.SUPER_ADMIN, secretariaId: null },
        "secretaria-2",
      ),
    ).toBe(true);
    expect(
      canAccessSecretaria(
        { id: "1", role: Role.GESTAO, secretariaId: null },
        "secretaria-2",
      ),
    ).toBe(false);
  });

  it("impede uma secretaria de alterar outra, mesmo sendo do mesmo eixo", () => {
    const educacao = {
      id: "1",
      role: Role.ADM_SECRETARIA,
      secretariaId: "secretaria-educacao",
    };

    expect(canAccessSecretaria(educacao, "secretaria-educacao")).toBe(true);
    expect(canAccessSecretaria(educacao, "secretaria-saude")).toBe(false);
  });

  it("bloqueia administrador de secretaria sem secretaria vinculada", () => {
    expect(
      canAccessSecretaria(
        { id: "1", role: Role.ADM_SECRETARIA, secretariaId: null },
        "secretaria-saude",
      ),
    ).toBe(false);
  });
});

