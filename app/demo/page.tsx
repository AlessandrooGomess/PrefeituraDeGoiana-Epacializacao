import { auth } from "@/auth";
import {
  isReadOnlyViewerEmail,
  parseViewerProfileKey,
} from "@/lib/auth/viewer";
import DemoAccessClient from "./DemoAccessClient";

export const metadata = {
  title: "Acesso de Demonstração — Portal de Infraestrutura",
  description:
    "Explore os perfis de visualização do Portal de Infraestrutura da Prefeitura de Goiana.",
};

export default async function DemoAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [params, session] = await Promise.all([searchParams, auth()]);

  const rawPerfil =
    typeof params.perfil === "string"
      ? params.perfil
      : typeof params.demo === "string"
        ? params.demo
        : null;

  const autoPerfil = parseViewerProfileKey(rawPerfil);
  const sessionEmail = session?.user?.email ?? null;
  const officialUserEmail =
    sessionEmail && !isReadOnlyViewerEmail(sessionEmail) ? sessionEmail : null;

  return (
    <DemoAccessClient
      autoPerfil={autoPerfil}
      officialUserEmail={officialUserEmail}
    />
  );
}
