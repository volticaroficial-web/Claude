/**
 * App Lock — trava uma rota como "tela inicial" do app.
 *
 * Quando travado, ao abrir o app do zero (cold boot), o guard no __root.tsx
 * redireciona automaticamente para a rota travada em vez de cair em "/".
 * Navegação interna continua funcionando normalmente.
 */
const KEY = "volticar_app_lock_path";

export function getLockedPath(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setLockedPath(path: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, path);
    window.dispatchEvent(new Event("app-lock-change"));
  } catch {
    /* ignore */
  }
}

export function clearLockedPath(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
    window.dispatchEvent(new Event("app-lock-change"));
  } catch {
    /* ignore */
  }
}

export function isPathLocked(path: string): boolean {
  return getLockedPath() === path;
}
