import Link from "next/link";
import { ArrowLeftRight, Eye } from "lucide-react";

interface ViewerModeBannerProps {
  description?: string;
  className?: string;
}

export function ViewerModeBanner({
  description = "este acesso é exclusivo para demonstração. A criação, edição e exclusão de dados estão desabilitadas.",
  className = "",
}: ViewerModeBannerProps) {
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs sm:text-sm font-medium text-blue-900 ${className}`.trim()}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <Eye className="h-4.5 w-4.5 shrink-0 text-blue-700" aria-hidden="true" />
        <span>
          <strong>Modo Somente Visualização:</strong> {description}
        </span>
      </div>

      <Link
        href="/demo"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-bold text-blue-800 shadow-2xs transition-colors hover:border-blue-500 hover:bg-blue-100/60"
      >
        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
        Trocar perfil
      </Link>
    </div>
  );
}
