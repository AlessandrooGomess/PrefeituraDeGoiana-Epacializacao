"use client";

import { useState, useEffect, useRef } from "react";
import { CheckCircle2, AlertCircle, Eye } from "lucide-react";
import { ObraInfoCard, ObraItemResumo } from "./ObraInfoCard";
import { EvolucaoFisicaCard, EtapaReal } from "./EvolucaoFisicaCard";
import { RegistroFotograficoCard, FotoItem } from "./RegistroFotograficoCard";
import { IntercorrenciasCard } from "./IntercorrenciasCard";
import { RegistroCampoActions } from "./RegistroCampoActions";
import {
  calcularMediaPonderada,
  statusPorPercentual,
} from "@/lib/obras/progresso";

function aplicarSubEtapa(
  etapas: EtapaReal[],
  etapaId: string,
  subEtapaId: string,
  concluida: boolean,
): EtapaReal[] {
  return etapas.map((etapa) => {
    if (etapa.id !== etapaId) return etapa;

    const subEtapas = etapa.subEtapas.map((sub) =>
      sub.id === subEtapaId
        ? {
            ...sub,
            status: concluida ? "CONCLUIDA" : "PENDENTE",
            percentualConcluido: concluida ? 100 : 0,
          }
        : sub,
    );
    const percentualConcluido = calcularMediaPonderada(
      subEtapas.map((sub) => ({
        percentual: sub.percentualConcluido,
        peso: sub.template.peso,
      })),
    );

    return {
      ...etapa,
      subEtapas,
      percentualConcluido,
      status: statusPorPercentual(percentualConcluido),
    };
  });
}

interface RegistroCampoFormProps {
  obras: ObraItemResumo[];
  obraInicialId?: string;
  somenteVisualizacao?: boolean;
}

export function RegistroCampoForm({
  obras,
  obraInicialId,
  somenteVisualizacao = false,
}: RegistroCampoFormProps) {
  const [selectedObraId, setSelectedObraId] = useState<string>(
    obraInicialId ?? obras[0]?.id ?? "",
  );
  const [fotos, setFotos] = useState<FotoItem[]>([]);
  const [intercorrencias, setIntercorrencias] = useState<string[]>([]);
  const [observacoes, setObservacoes] = useState<string>("");
  const [fotoErro, setFotoErro] = useState<string | null>(null);
  const [observacoesErro, setObservacoesErro] = useState<string | null>(null);

  const [etapas, setEtapas] = useState<EtapaReal[]>([]);
  const [etapasCarregadas, setEtapasCarregadas] = useState(false);
  const progressoGeral = calcularMediaPonderada(
    etapas.map((e) => ({
      percentual: e.percentualConcluido,
      peso: e.template.peso,
    })),
  );
  const filaRef = useRef<Promise<void>>(Promise.resolve());

  const obraSelecionada = obras.find((o) => o.id === selectedObraId);
  const statusBloqueados = ["PLANEJADA", "ORDEM_EMITIDA"];
  const isBloqueada =
    obraSelecionada && obraSelecionada.status
      ? statusBloqueados.includes(obraSelecionada.status)
      : false;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingType, setSubmittingType] = useState<
    "rascunho" | "envio" | null
  >(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedObraId) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEtapasCarregadas(false);
    fetch(`/api/obras/${selectedObraId}/etapas`)
      .then((res) => res.json())
      .then((data) => {
        setEtapas(data.etapas ?? []);
        setEtapasCarregadas(true);
      })
      .catch(() => {
        setEtapas([]);
        setEtapasCarregadas(true);
      });
  }, [selectedObraId]);

  const handleToggleIntercorrencia = (id: string) => {
    setIntercorrencias((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    if (observacoesErro) setObservacoesErro(null);
  };

  const handleToggleSubEtapa = (
    etapaId: string,
    subEtapaId: string,
    concluida: boolean,
  ) => {
    if (somenteVisualizacao) return;

    // 1. Atualiza a tela imediatamente
    setEtapas((prev) => aplicarSubEtapa(prev, etapaId, subEtapaId, concluida));
    setMensagemErro(null);

    // 2. Envia ao servidor em fila (um por vez) para evitar corrida no cálculo da etapa
    const obraId = selectedObraId;
    filaRef.current = filaRef.current.then(async () => {
      try {
        const res = await fetch(
          `/api/obras/${obraId}/subetapas/${subEtapaId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ concluida }),
          },
        );
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.message);
        }
      } catch (err) {
        // 3. Desfaz a marcação se o servidor recusar
        setEtapas((prev) =>
          aplicarSubEtapa(prev, etapaId, subEtapaId, !concluida),
        );
        setMensagemErro(
          err instanceof Error && err.message
            ? err.message
            : "Não foi possível salvar a etapa. Verifique sua conexão.",
        );
      }
    });
  };

  const submitRegistro = async (status: "RASCUNHO" | "ENVIADO") => {
    if (somenteVisualizacao) return;

    setMensagemSucesso(null);
    setMensagemErro(null);
    setFotoErro(null);
    setObservacoesErro(null);

    if (status === "ENVIADO" && fotos.length === 0) {
      setFotoErro(
        "Pelo menos uma foto com registro fotográfico é obrigatória para enviar a medição.",
      );
      return;
    }

    const obsTrim = observacoes.trim();

    if (
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi.test(observacoes)
    ) {
      setObservacoesErro(
        "Código de script malicioso não é permitido nas observações.",
      );
      return;
    }

    if (observacoes.length > 5000) {
      setObservacoesErro(
        "As observações adicionais não podem ultrapassar 5.000 caracteres.",
      );
      return;
    }

    if (intercorrencias.includes("OUTROS") && obsTrim.length < 10) {
      setObservacoesErro(
        "Ao selecionar 'Outros', detalhe o motivo nas observações adicionais (mínimo de 10 caracteres).",
      );
      return;
    }

    setIsSubmitting(true);
    setSubmittingType(status === "RASCUNHO" ? "rascunho" : "envio");

    const payload = {
      status,
      intercorrencias,
      observacoes: obsTrim || null,
      fotos: fotos.map((f) => ({
        url: f.url.startsWith("blob:")
          ? "/fotos/obra-escola-angelo.jpg"
          : f.url,
        descricao: f.descricao ?? null,
        latitude: f.latitude ?? null,
        longitude: f.longitude ?? null,
      })),
    };

    try {
      const obraIdTarget = selectedObraId || obras[0]?.id;
      if (!obraIdTarget) {
        throw new Error("Nenhuma obra selecionada para a vistoria.");
      }

      const res = await fetch(`/api/obras/${obraIdTarget}/registros-campo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Erro ao processar a solicitação.");
      }

      setMensagemSucesso(
        status === "RASCUNHO"
          ? "Rascunho da vistoria salvo com sucesso!"
          : "Medição de campo enviada com sucesso!",
      );

      if (status === "ENVIADO") {
        setFotos([]);
        setIntercorrencias([]);
        setObservacoes("");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Erro desconhecido ao salvar vistoria.";
      setMensagemErro(msg);
    } finally {
      setIsSubmitting(false);
      setSubmittingType(null);
    }
  };

  return (
    <div className="space-y-3.5 md:space-y-5">
      {somenteVisualizacao && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs md:text-sm font-medium text-blue-900"
        >
          <Eye className="h-4.5 w-4.5 shrink-0 text-blue-700" aria-hidden="true" />
          <span>
            <strong>Modo Somente Visualização:</strong> você pode alternar entre as obras acima e inspecionar o progresso das etapas, mas o envio de medições, fotos e intercorrências está desabilitado neste perfil.
          </span>
        </div>
      )}

      {mensagemSucesso && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800 shadow-xs">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{mensagemSucesso}</span>
        </div>
      )}

      {mensagemErro && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-800 shadow-xs">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{mensagemErro}</span>
        </div>
      )}

      <ObraInfoCard
        obras={obras}
        selectedObraId={selectedObraId}
        onSelectObra={setSelectedObraId}
        tituloFallback="Nenhuma obra selecionada"
        subtituloFallback="Selecione uma obra acima para iniciar a vistoria"
      />

      {etapasCarregadas && (
        <EvolucaoFisicaCard
          etapas={etapas}
          progressoGeral={progressoGeral}
          somenteLeitura={isBloqueada || somenteVisualizacao}
          mensagemBloqueio={
            somenteVisualizacao
              ? "Os checkboxes das subetapas estão bloqueados no modo somente visualização."
              : "A evolução física desta obra ainda não pode ser editada pois ela não está em andamento."
          }
          onToggleSubEtapa={handleToggleSubEtapa}
        />
      )}

      <fieldset
        disabled={somenteVisualizacao}
        className={`m-0 border-0 p-0 grid gap-3.5 md:grid-cols-2 md:gap-5 ${
          somenteVisualizacao ? "pointer-events-none opacity-75" : ""
        }`}
      >
        <RegistroFotograficoCard
          fotos={fotos}
          onChangeFotos={(novas) => {
            setFotos(novas);
            if (novas.length > 0) setFotoErro(null);
          }}
          erro={fotoErro}
        />

        <IntercorrenciasCard
          selecionadas={intercorrencias}
          onToggle={handleToggleIntercorrencia}
          observacoes={observacoes}
          onChangeObservacoes={(val) => {
            setObservacoes(val);
            if (observacoesErro) setObservacoesErro(null);
          }}
          erro={observacoesErro}
        />
      </fieldset>

      {!somenteVisualizacao && (
        <RegistroCampoActions
          onSalvarRascunho={() => submitRegistro("RASCUNHO")}
          onEnviarMedicao={() => submitRegistro("ENVIADO")}
          loading={isSubmitting}
          submittingType={submittingType}
        />
      )}
    </div>
  );
}
