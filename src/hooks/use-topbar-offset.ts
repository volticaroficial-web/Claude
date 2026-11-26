import { useEffect } from "react";

/**
 * Publica em `--vc-topbar-h` a altura da barra superior que fica fixa ao rolar
 * (as barras marcadas com [data-vc-topbar]). Essa variável é a régua usada por
 * `stick-below-bar`, para que cada página grude exatamente embaixo dela em
 * qualquer largura — inclusive dentro do app, somando a área do relógio/bateria.
 *
 * Barras que não são fixas (como o cabeçalho "Início" do desktop, que sai
 * rolando junto) não são marcadas: a régua fica 0 e o conteúdo gruda no topo.
 */
export function useTopbarOffset() {
  useEffect(() => {
    const publish = () => {
      let h = 0;
      document.querySelectorAll<HTMLElement>("[data-vc-topbar]").forEach((el) => {
        if (el.offsetParent === null) return; // escondida no breakpoint atual
        h = Math.max(h, Math.round(el.offsetHeight));
      });
      document.documentElement.style.setProperty("--vc-topbar-h", `${h}px`);
    };

    publish();
    const ro = new ResizeObserver(publish);
    document.querySelectorAll("[data-vc-topbar]").forEach((el) => ro.observe(el));
    window.addEventListener("resize", publish);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", publish);
    };
  }, []);
}
