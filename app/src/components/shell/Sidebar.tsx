"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

interface NavigationItem {
  label: string;
  href?: string;
  icon: IconName;
  badge?: string;
}

type IconName =
  | "dashboard"
  | "agents"
  | "crm"
  | "whatsapp"
  | "calendar"
  | "analytics"
  | "automation"
  | "billing"
  | "settings";

const navigation: NavigationItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "dashboard",
  },
  {
    label: "AI Agents",
    href: "/agents",
    icon: "agents",
  },
  {
    label: "CRM",
    href: "/crm",
    icon: "crm",
  },
  {
    label: "WhatsApp",
    href: "/conversations",
    icon: "whatsapp",
  },
  {
    label: "Calendar",
    icon: "calendar",
    badge: "Próximo",
  },
  {
    label: "Analytics",
    icon: "analytics",
    badge: "Próximo",
  },
  {
    label: "Automation",
    icon: "automation",
    badge: "Próximo",
  },
];

const secondaryNavigation: NavigationItem[] = [
  {
    label: "Suscripción",
    href: "/subscriptions",
    icon: "billing",
  },
  {
    label: "Configuración",
    icon: "settings",
    badge: "Próximo",
  },
];

function NavigationIcon({ name }: { name: IconName }) {
  const common = {
    width: 19,
    height: 19,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  const paths: Record<IconName, React.ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    agents: (
      <>
        <path d="M12 3a6 6 0 0 0-6 6v2a4 4 0 0 0-2 3.5V17a3 3 0 0 0 3 3h2" />
        <path d="M12 3a6 6 0 0 1 6 6v2a4 4 0 0 1 2 3.5V17a3 3 0 0 1-3 3h-2" />
        <path d="M9 10h.01M15 10h.01M9 15h6" />
      </>
    ),
    crm: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
        <path d="M16 5h5M18.5 2.5v5M16 13h5M16 17h5" />
      </>
    ),
    whatsapp: (
      <>
        <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.45L3 20l1.05-5.4A8.5 8.5 0 1 1 21 11.5Z" />
        <path d="M8.5 8.5c.8 3 2 4.2 5 5" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    analytics: (
      <>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </>
    ),
    automation: (
      <>
        <path d="M5 5h5v5H5zM14 14h5v5h-5z" />
        <path d="M10 7.5h3.5A3.5 3.5 0 0 1 17 11v3M14 16.5h-3.5A3.5 3.5 0 0 1 7 13v-3" />
      </>
    ),
    billing: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18M7 15h3" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1V21h-4v-.09a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1-.4H3v-4h.09a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1V3h4v.09a1.7 1.7 0 0 0 1.1 1.6 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.14.36.35.69.6 1 .28.3.63.44 1 .5h.09v4H21a1.7 1.7 0 0 0-1.6.5Z" />
      </>
    ),
  };

  return <svg {...common}>{paths[name]}</svg>;
}

function NavigationGroup({
  items,
  pathname,
  onNavigate,
}: {
  items: NavigationItem[];
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : Boolean(item.href && pathname.startsWith(item.href));

        const content = (
          <>
            <NavigationIcon name={item.icon} />

            <span className="flex-1">{item.label}</span>

            {item.badge && (
              <span className="rounded-full border border-ava-border bg-ava-panelHover px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ava-textMuted">
                {item.badge}
              </span>
            )}
          </>
        );

        if (!item.href) {
          return (
            <div
              key={item.label}
              className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ava-textMuted opacity-55"
              title="Módulo próximo"
            >
              {content}
            </div>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={[
              "group flex items-center gap-3 rounded-xl px-3 py-2.5",
              "text-sm font-medium",
              active ? "ava-nav-active" : "ava-nav-item",
            ].join(" ")}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Cerrar navegación"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md lg:hidden"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col",
          "ava-sidebar",
          "transition-transform duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="ava-sidebar-header flex h-20 items-center justify-between px-5">
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center gap-3"
          >
            <div className="ava-brand-mark flex h-11 w-11 items-center justify-center rounded-2xl">
              <span className="text-sm font-black tracking-tight text-cyan-100">
                AVA
              </span>
            </div>

            <div>
              <p className="font-bold tracking-tight text-ava-text">AVA OS</p>
              <p className="text-[11px] text-ava-textMuted">
                Enterprise AI System
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="ava-topbar-control rounded-xl p-2 lg:hidden"
            aria-label="Cerrar menú"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-ava-textMuted">
            Operaciones
          </p>

          <NavigationGroup
            items={navigation}
            pathname={pathname}
            onNavigate={onClose}
          />

          <div className="my-6 border-t border-ava-border" />

          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-ava-textMuted">
            Administración
          </p>

          <NavigationGroup
            items={secondaryNavigation}
            pathname={pathname}
            onNavigate={onClose}
          />
        </div>

        <div className="border-t border-ava-border p-4">
          <div className="ava-system-card rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-ava-text">Sistema</p>

              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.65)]" />
            </div>

            <p className="mt-2 text-xs leading-5 text-ava-textMuted">
              Firebase y Dashboard Runtime operativos.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
