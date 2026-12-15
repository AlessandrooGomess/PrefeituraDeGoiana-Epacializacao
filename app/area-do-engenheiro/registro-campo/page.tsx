import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isReadOnlyViewerEmail } from "@/lib/auth/viewer";
import { prisma } from "@/lib/prisma";
import { filtroObrasAreaEngenheiro } from "@/lib/obras/filtro-area-engenheiro";
import { RegistroCampoForm } from "@/components/registro-campo/RegistroCampoForm";
import { EngenheiroShell } from "@/components/area-engenheiro/EngenheiroShell";

interface RegistroCampoPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function RegistroCampoPage({ searchParams }: RegistroCampoPageProps) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const allowedRoles: Role[] = [Role.ENGENHEIRO, Role.SUPER_ADMIN, Role.GESTAO];

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/area-do-servidor");
  }

  // Busca obras reais vinculadas ao engenheiro logado ou à secretaria dele
  const obras = await prisma.obra.findMany({
    where: filtroObrasAreaEngenheiro(session.user),
    select: {
      id: true,
      titulo: true,
      numeroOrdemServico: true,
      bairro: true,
      empresaContratada: true,
      status: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  // Obra escolhida na tela de Início (?obra=<id>); só é aceita se estiver entre as obras do usuário
  const { obra: obraParam } = await searchParams;
  const obraInicialId = obras.find((obra) => obra.id === obraParam)?.id;

  const isViewer = isReadOnlyViewerEmail(session.user.email);
  const currentUser = {
    name: session.user.name ?? session.user.email ?? "Engenheiro",
    email: session.user.email,
    role: session.user.role,
  };

  return (
    <EngenheiroShell
      titulo="Novo Registro"
      user={currentUser}
      fecharHref="/area-do-engenheiro"
    >
      {/* Título e Subtítulo */}
      <div className="space-y-0.5 md:space-y-1">
        <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-slate-900">
          Registro de Campo
        </h2>
        <p className="text-xs md:text-sm text-slate-500">
          {isViewer
            ? "Visualização demonstrativa do diário de vistoria e avanço por subetapas."
            : "Preencha os dados da vistoria diária."}
        </p>
      </div>

      {/* Orquestrador de Cards e Estados */}
      <RegistroCampoForm
        obras={obras}
        obraInicialId={obraInicialId}
        somenteVisualizacao={isViewer}
      />
    </EngenheiroShell>
  );
}
