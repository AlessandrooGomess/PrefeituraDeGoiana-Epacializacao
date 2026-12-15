"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Building2,
  Eye,
  HardHat,
  Loader2,
  Lock,
  Map as MapIcon,
} from "lucide-react";
import {
  VIEWER_DEMO_PASSWORD,
  VIEWER_PROFILES,
  type ViewerProfileKey,
} from "@/lib/auth/viewer";

interface DemoAccessClientProps {
  autoPerfil: ViewerProfileKey | null;
  officialUserEmail: string | null;
}

const PROFILE_ICONS: Record<ViewerProfileKey, typeof BarChart3> = {
  prefeito: BarChart3,
  secretaria: Building2,
  engenheiro: HardHat,
};

export default function DemoAccessClient({
  autoPerfil,
  officialUserEmail,
}: DemoAccessClientProps) {
  const router = useRouter();
  const [activeKey, setActiveKey] = useState<ViewerProfileKey | null>(
    officialUserEmail ? null : autoPerfil,
  );
  const [error, setError] = useState<string | null>(null);
  const autoTriggeredRef = useRef(false);

  const entrarComoVisualizador = useCallback(
    async (perfilKey: ViewerProfileKey) => {
      const profile = VIEWER_PROFILES[perfilKey];
      setActiveKey(perfilKey);
      setError(null);

      try {
        const result = await signIn("credentials", {
          email: profile.email,
          password: VIEWER_DEMO_PASSWORD,
          redirect: false,
        });

        if (!result || result.error) {
          setError(
            "Não foi possível iniciar a sessão de demonstração no momento. Tente novamente.",
          );
          setActiveKey(null);
          return;
        }

        router.replace(profile.targetHref);
        router.refresh();
      } catch {
        setError("Falha de conexão ao iniciar o modo de visualização.");
        setActiveKey(null);
      }
    },
    [router],
  );

  useEffect(() => {
    if (!autoPerfil || officialUserEmail || autoTriggeredRef.current) return;
    autoTriggeredRef.current = true;
    // Dispara login automático apenas para os 3 perfis de visualização quando acessado via QR Code direto
    const timer = window.setTimeout(() => {
      void entrarComoVisualizador(autoPerfil);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [autoPerfil, officialUserEmail, entrarComoVisualizador]);

  // Tela limpa de redirecionamento instantâneo quando o QR Code aponta direto para um perfil
  if (autoPerfil && !officialUserEmail && activeKey === autoPerfil && !error) {
    const profile = VIEWER_PROFILES[autoPerfil];
    return (
      <main className="min-h-dvh w-full flex items-center justify-center bg-[#F4F7FB] p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-goiana.png"
            alt="Logo Prefeitura de Goiana"
            className="h-14 w-auto object-contain"
          />
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3.5 py-1 text-xs font-bold text-[#1170D6]">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Modo Somente Visualização
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Abrindo {profile.label}...
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Conectando automaticamente ao perfil de demonstração.
          </p>
          <Loader2
            className="h-7 w-7 animate-spin text-[#1170D6] mt-1"
            aria-hidden="true"
          />
        </div>
      </main>
    );
  }

  const orderedProfiles: ViewerProfileKey[] = [
    "prefeito",
    "secretaria",
    "engenheiro",
  ];

  return (
    <main className="min-h-dvh w-full relative flex flex-col items-center justify-center bg-[#F4F7FB] px-4 py-8 sm:px-6">
      <div className="absolute top-0 left-0 w-full h-2 bg-[#0F2748]" />

      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-goiana.png"
              alt="Logo Prefeitura de Goiana"
              className="h-13 w-auto object-contain shrink-0"
            />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1170D6]">
                Portal de Infraestrutura
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Acesso de Demonstração
              </h1>
            </div>
          </div>

          <span className="inline-flex self-start sm:self-center items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
            <Eye className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            Somente Visualização
          </span>
        </div>

        <p className="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
          Escolha abaixo qual visão da plataforma deseja explorar com{" "}
          <strong>1 toque</strong>, sem precisar digitar e-mail ou senha:
        </p>

        {officialUserEmail && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            Você está autenticado com a conta oficial{" "}
            <strong>{officialUserEmail}</strong>. Selecionar um perfil abaixo
            substituirá sua sessão atual pelo perfil de visualização.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 grid gap-3">
          {orderedProfiles.map((key) => {
            const profile = VIEWER_PROFILES[key];
            const Icon = PROFILE_ICONS[key];
            const isLoading = activeKey === key;
            const isDisabled = activeKey !== null;

            return (
              <button
                key={key}
                type="button"
                disabled={isDisabled}
                onClick={() => void entrarComoVisualizador(key)}
                className="group w-full text-left rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#1170D6] hover:bg-blue-50/40 focus:outline-none focus:ring-2 focus:ring-[#1170D6] disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F2748] text-white group-hover:bg-[#1170D6] transition-colors">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm sm:text-base font-bold text-slate-900">
                        {profile.label}
                      </strong>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {profile.roleBadge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                      {profile.description}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 flex items-center justify-center h-9 w-9 rounded-full bg-slate-100 text-slate-700 group-hover:bg-[#1170D6] group-hover:text-white transition-colors">
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                </span>
              </button>
            );
          })}

          <Link
            href="/"
            className="group w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-all hover:border-[#1170D6] hover:bg-blue-50/40 flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <MapIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm sm:text-base font-bold text-slate-900">
                    Mapa Público Interativo
                  </strong>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Visão do Cidadão
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Espacialização das obras de Goiana com filtro Perto de Mim e
                  Carteira de Projetos.
                </p>
              </div>
            </div>

            <span className="shrink-0 flex items-center justify-center h-9 w-9 rounded-full bg-white border border-slate-200 text-slate-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition-colors">
              <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            Alterações e cadastros estão bloqueados nos perfis de visualização.
          </span>
          <Link
            href="/login"
            className="font-semibold text-[#1170D6] hover:underline shrink-0"
          >
            Login institucional
          </Link>
        </div>
      </div>
    </main>
  );
}
