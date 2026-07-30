"use client";

import { useRouter } from "next/navigation";

import { logout } from "@/lib/auth";

interface UserMenuProps {
  onClose: () => void;
}

export default function UserMenu({ onClose }: UserMenuProps) {
  const router = useRouter();

  async function handleLogout() {
    try {
      await logout();
      onClose();
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("No se pudo cerrar la sesión:", error);
    }
  }

  function go(path: string) {
    onClose();
    router.push(path);
  }

  return (
    <div className="absolute right-0 top-14 z-50 w-64 overflow-hidden rounded-2xl border border-ava-border bg-ava-surface/95 p-2 shadow-2xl shadow-black/40 backdrop-blur-2xl">
      <button
        type="button"
        onClick={() => go("/profile")}
        className="w-full rounded-xl px-4 py-3 text-left text-sm font-medium text-ava-textSecondary transition hover:bg-ava-panelHover hover:text-ava-text"
      >
        Mi perfil
      </button>

      <button
        type="button"
        onClick={() => go("/company")}
        className="w-full rounded-xl px-4 py-3 text-left text-sm font-medium text-ava-textSecondary transition hover:bg-ava-panelHover hover:text-ava-text"
      >
        Empresa
      </button>

      <div className="my-2 border-t border-ava-border" />

      <button
        type="button"
        onClick={() => void handleLogout()}
        className="w-full rounded-xl px-4 py-3 text-left text-sm font-medium text-rose-300 transition hover:bg-rose-400/10 hover:text-rose-200"
      >
        Cerrar sesión
      </button>
    </div>
  );
}
