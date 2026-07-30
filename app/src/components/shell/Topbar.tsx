"use client";

import { useState } from "react";

import UserMenu from "@/components/profile/UserMenu";
import { useAppShellRuntime } from "@/components/shell/AppShellContext";
import Avatar from "@/components/ui/Avatar";
import StatusBadge from "@/components/ui/StatusBadge";

interface TopbarProps {
  onOpenNavigation: () => void;
}

function formatPlan(plan?: string) {
  if (!plan) {
    return "Starter";
  }

  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

export default function Topbar({ onOpenNavigation }: TopbarProps) {
  const { runtime, loading } = useAppShellRuntime();
  const [menuOpen, setMenuOpen] = useState(false);

  const companyName = runtime?.company.name || "AVA OS";

  const userName = runtime?.company.name || "Usuario AVA";

  return (
    <header className="ava-topbar sticky top-0 z-30 flex h-20 items-center px-4 sm:px-6 lg:px-10">
      <button
        type="button"
        onClick={onOpenNavigation}
        className="ava-topbar-control mr-3 rounded-xl p-2.5 lg:hidden"
        aria-label="Abrir navegación"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="hidden h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_14px_rgba(167,139,250,0.85)] sm:block" />

          <p className="truncate text-sm font-semibold text-ava-text">
            {loading ? "Cargando workspace..." : companyName}
          </p>
        </div>

        <p className="mt-1 text-xs text-ava-textMuted">
          Enterprise Intelligence Workspace
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <div className="hidden sm:block">
          <StatusBadge
            status={
              runtime?.company.status === "active" ? "success" : "warning"
            }
          >
            {runtime?.company.status === "active"
              ? "Sistema activo"
              : "Verificando"}
          </StatusBadge>
        </div>

        <div className="ava-topbar-control hidden rounded-xl px-3.5 py-2 md:block">
          <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-ava-textMuted">
            Plan actual
          </p>

          <p className="mt-0.5 text-xs font-semibold text-ava-text">
            {formatPlan(runtime?.company.plan)}
          </p>
        </div>

        <button
          type="button"
          className="ava-topbar-control relative rounded-xl p-2.5"
          aria-label="Notificaciones"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>

          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="rounded-xl border border-transparent p-0.5 transition hover:border-cyan-400/50 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            aria-expanded={menuOpen}
            aria-label="Abrir menú de usuario"
          >
            <Avatar name={userName} size="md" />
          </button>

          {menuOpen && <UserMenu onClose={() => setMenuOpen(false)} />}
        </div>
      </div>
    </header>
  );
}
