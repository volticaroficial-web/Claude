// Global mobile keyboard awareness.
// - Tracks the on-screen keyboard via visualViewport and exposes its height
//   as the CSS variable --kb-inset on <html> (0px when keyboard is closed).
// - When an input/textarea/select/contenteditable gains focus on a small
//   screen, scrolls it into view so it sits above the keyboard.
// Safe to call multiple times: re-init is a no-op.

let initialized = false;

const FOCUSABLE = "input, textarea, select, [contenteditable=''], [contenteditable='true']";

function isEditable(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.matches('input[type="hidden"], input[type="submit"], input[type="button"], input[type="checkbox"], input[type="radio"], input[type="range"]')) {
    return false;
  }
  return el.matches(FOCUSABLE);
}

function scrollFocusedIntoView(el: HTMLElement) {
  // Defer to let the keyboard finish opening / layout settle.
  const run = () => {
    try {
      const vv = window.visualViewport;
      const rect = el.getBoundingClientRect();
      const viewportH = vv ? vv.height : window.innerHeight;
      const pad = 24; // breathing room above the keyboard
      // Bottom of the element relative to the visual viewport top.
      const bottomFromTop = rect.bottom - (vv ? vv.offsetTop : 0);
      const overflow = bottomFromTop - (viewportH - pad);
      if (overflow > 0) {
        // Prefer a marked container ([data-vc-scroll]) so overlays like the
        // route-planner drawer scroll internally instead of pushing the window.
        const marked = el.closest("[data-vc-scroll]") as HTMLElement | null;
        if (marked && marked.scrollHeight > marked.clientHeight) {
          marked.scrollBy({ top: overflow, behavior: "smooth" });
          return;
        }
        // Otherwise, prefer scrolling the nearest scroll container; window scroll as fallback.
        let parent: HTMLElement | null = el.parentElement;
        let scrolled = false;
        while (parent && parent !== document.body) {
          const cs = getComputedStyle(parent);
          const oy = cs.overflowY;
          if ((oy === "auto" || oy === "scroll") && parent.scrollHeight > parent.clientHeight) {
            parent.scrollBy({ top: overflow, behavior: "smooth" });
            scrolled = true;
            break;
          }
          parent = parent.parentElement;
        }
        if (!scrolled) {
          window.scrollBy({ top: overflow, behavior: "smooth" });
        }
      } else if (overflow > -pad) {
        // Already visible — nothing to do.
      } else {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    } catch { /* ignore */ }
  };
  // Two passes: immediate + after keyboard animation.
  requestAnimationFrame(run);
  setTimeout(run, 280);
}

export function initKeyboardAware() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const root = document.documentElement;
  root.style.setProperty("--kb-inset", "0px");

  const vv = window.visualViewport;
  const updateInset = () => {
    if (!vv) return;
    // Keyboard height ≈ layout height - visual viewport height - offsetTop.
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    root.style.setProperty("--kb-inset", `${Math.round(kb)}px`);
    root.classList.toggle("kb-open", kb > 80);
  };
  if (vv) {
    vv.addEventListener("resize", updateInset);
    vv.addEventListener("scroll", updateInset);
    updateInset();
  }

  document.addEventListener(
    "focusin",
    (e) => {
      const t = e.target as Element | null;
      if (!isEditable(t)) return;
      scrollFocusedIntoView(t);
    },
    true,
  );
}
