// Detecta el contexto real de apertura de la PWA, también en iOS.
export function abiertaComoAplicacion(): boolean {
  if (typeof window === "undefined") return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true
}
