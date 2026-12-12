"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUser } from "@/components/user-provider";

type Section = "inicio" | "biblioteca" | "salon" | "acerca" | "acceso";

function sectionFor(pathname: string): Section | null {
  if (pathname === "/home") return "inicio";
  if (pathname === "/biblioteca" || pathname.startsWith("/galeria/")) return "biblioteca";
  if (pathname === "/salon") return "salon";
  if (pathname === "/acerca") return "acerca";
  if (pathname === "/acceso") return "acceso";
  return null;
}

/** Botón con el nombre del usuario y un desplegable con «Cerrar sesión». */
function UserMenu({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Clic fuera o Escape cierran el menú.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="av-user-menu" ref={wrapRef}>
      <button
        type="button"
        className="btn ghost auth-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="av-user-dropdown"
        onClick={() => setOpen((o) => !o)}
      >
        {name} ▾
      </button>
      {open && (
        <div id="av-user-dropdown" className="av-user-dropdown" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

export function Nav() {
  const pathname = usePathname();
  const { user, logout } = useUser();
  const [open, setOpen] = useState(false);

  const current = sectionFor(pathname);
  const activeClass = (s: Section) => (current === s ? "active" : undefined);
  const close = () => setOpen(false);

  // Escape cierra el panel móvil.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <nav className="av-nav">
        <Link href="/home" className="logo" onClick={close} aria-label="Arcade Vault, ir al inicio">
          <div className="logo-mark" />
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/home" className={activeClass("inicio")}>
            Inicio
          </Link>
          <Link href="/biblioteca" className={activeClass("biblioteca")}>
            Biblioteca
          </Link>
          <Link href="/salon" className={activeClass("salon")}>
            Salón de la Fama
          </Link>
          <Link href="/acerca" className={activeClass("acerca")}>
            Acerca de
          </Link>
        </div>
        <div className="spacer" />
        <div className="coin-counter">
          <span className="coin" />
          <span>CRÉDITOS · 03</span>
        </div>
        {user ? (
          <UserMenu name={user.name} onSignOut={logout} />
        ) : (
          <Link href="/acceso" className="btn auth-btn">
            Iniciar Sesión
          </Link>
        )}
        <button
          type="button"
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
          aria-expanded={open}
          aria-controls="av-mobile-panel"
        >
          ≡
        </button>
      </nav>

      <div className={"av-mobile-backdrop" + (open ? " open" : "")} onClick={close} aria-hidden="true" />
      <aside id="av-mobile-panel" className={"av-mobile-panel" + (open ? " open" : "")} inert={!open}>
        <div className="pixel neon-cyan" style={{ fontSize: 11, marginBottom: 16 }}>
          MENÚ
        </div>
        <Link href="/home" className={activeClass("inicio")} onClick={close}>
          Inicio
        </Link>
        <Link href="/biblioteca" className={activeClass("biblioteca")} onClick={close}>
          Biblioteca
        </Link>
        <Link href="/salon" className={activeClass("salon")} onClick={close}>
          Salón de la Fama
        </Link>
        <Link href="/acerca" className={activeClass("acerca")} onClick={close}>
          Acerca de
        </Link>
        <Link href="/acceso" className={activeClass("acceso")} onClick={close}>
          {user ? "Cuenta" : "Iniciar Sesión"}
        </Link>
        {user && (
          <button
            type="button"
            className="av-mobile-logout"
            onClick={() => {
              close();
              logout();
            }}
          >
            Cerrar sesión
          </button>
        )}
        <div style={{ flex: 1 }} />
        <div className="pixel" style={{ fontSize: 9, color: "var(--ink-faint)", letterSpacing: "0.16em" }}>
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}
