"use client";

import { useEffect } from "react";

/**
 * Animación de aparición: añade `.in` a cada `.reveal` dentro de `scope` cuando entra en pantalla.
 * Solo añade la clase y nunca la quita. Con <Activity>, el efecto se vuelve a ejecutar al
 * mostrar de nuevo la ruta y las secciones ya reveladas siguen visibles.
 */
export function Reveal({ scope = ".home" }: { scope?: string }) {
  useEffect(() => {
    const els = document.querySelectorAll(`${scope} .reveal:not(.in)`);
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [scope]);

  return null;
}
