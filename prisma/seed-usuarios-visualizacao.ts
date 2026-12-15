import fs from "node:fs";
import path from "node:path";
import { PrismaClient, Role } from "@prisma/client";
import { hash } from "bcryptjs";

function readDatabaseUrlFromEnvFile(): string | undefined {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return undefined;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/);
    if (match) return match[1].trim();
  }
  return undefined;
}

function getDatasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL ?? readDatabaseUrlFromEnvFile();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connect_timeout")) {
      url.searchParams.set("connect_timeout", "30");
    }
    if (!url.searchParams.has("pool_timeout")) {
      url.searchParams.set("pool_timeout", "30");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const datasourceUrl = getDatasourceUrl();
const prisma = new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined);

const SENHA_VISUALIZADOR = "visualizador";

async function main() {
  console.log("🔐 [1/3] Gerando hash para as contas de visualização...");
  const passwordHash = await hash(SENHA_VISUALIZADOR, 12);

  const [seduo, sesau] = await Promise.all([
    prisma.secretaria.findFirst({ where: { sigla: "SEDUO" }, select: { id: true, sigla: true } }),
    prisma.secretaria.findFirst({ where: { sigla: "SESAU" }, select: { id: true, sigla: true } }),
  ]);

  if (!seduo) {
    throw new Error("Secretaria SEDUO não encontrada no banco.");
  }

  console.log("👥 [2/3] Criando/atualizando os 3 logins exclusivos de visualização...");

  const demoPrefeito = await prisma.usuario.upsert({
    where: { email: "demo.prefeito@goiana.pe.gov.br" },
    update: {
      nome: "Visualizador — Gestão / Prefeito",
      cargo: "Perfil de Demonstração (Somente Leitura)",
      role: Role.GESTAO,
      secretariaId: null,
      ativo: true,
      passwordHash,
    },
    create: {
      nome: "Visualizador — Gestão / Prefeito",
      email: "demo.prefeito@goiana.pe.gov.br",
      cargo: "Perfil de Demonstração (Somente Leitura)",
      role: Role.GESTAO,
      secretariaId: null,
      ativo: true,
      passwordHash,
    },
  });
  console.log(`   ✅ ${demoPrefeito.email} (${demoPrefeito.role})`);

  const demoSecretaria = await prisma.usuario.upsert({
    where: { email: "demo.secretaria@goiana.pe.gov.br" },
    update: {
      nome: "Visualizador — Secretaria Municipal",
      cargo: "Perfil de Demonstração (Somente Leitura)",
      role: Role.ADM_SECRETARIA,
      secretariaId: seduo.id,
      ativo: true,
      passwordHash,
    },
    create: {
      nome: "Visualizador — Secretaria Municipal",
      email: "demo.secretaria@goiana.pe.gov.br",
      cargo: "Perfil de Demonstração (Somente Leitura)",
      role: Role.ADM_SECRETARIA,
      secretariaId: seduo.id,
      ativo: true,
      passwordHash,
    },
  });
  console.log(`   ✅ ${demoSecretaria.email} (${demoSecretaria.role} · ${seduo.sigla})`);

  // Vincula o engenheiro de visualização à SESAU para não aparecer na listagem de engenheiros da SEDUO
  const demoEngenheiro = await prisma.usuario.upsert({
    where: { email: "demo.engenheiro@goiana.pe.gov.br" },
    update: {
      nome: "Visualizador — Engenheiro de Campo",
      cargo: "Perfil de Demonstração (Somente Leitura)",
      role: Role.ENGENHEIRO,
      secretariaId: sesau?.id ?? null,
      ativo: true,
      passwordHash,
    },
    create: {
      nome: "Visualizador — Engenheiro de Campo",
      email: "demo.engenheiro@goiana.pe.gov.br",
      cargo: "Perfil de Demonstração (Somente Leitura)",
      role: Role.ENGENHEIRO,
      secretariaId: sesau?.id ?? null,
      ativo: true,
      passwordHash,
    },
  });
  console.log(`   ✅ ${demoEngenheiro.email} (${demoEngenheiro.role})`);

  console.log("🏗️  [3/3] Vinculando obras de demonstração ao engenheiro visualizador (sem alterar obras de outros engenheiros)...");
  const ordensDemo = ["OS-901/2026", "OS-902/2026", "OS-903/2026"];
  const vinculadas = await prisma.obra.updateMany({
    where: {
      numeroOrdemServico: { in: ordensDemo },
      deletedAt: null,
      OR: [{ engenheiroId: null }, { engenheiroId: demoEngenheiro.id }],
    },
    data: {
      engenheiroId: demoEngenheiro.id,
    },
  });

  const totalObrasDemoEng = await prisma.obra.count({
    where: { engenheiroId: demoEngenheiro.id, deletedAt: null },
  });
  console.log(
    `   ↳ Obras vinculadas ao engenheiro visualizador: ${totalObrasDemoEng} obra(s) (atualizadas agora: ${vinculadas.count})`,
  );

  console.log("\n🎉 Contas de visualização prontas com sucesso!");
}

main()
  .catch((error) => {
    console.error("❌ Erro ao configurar contas de visualização:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
