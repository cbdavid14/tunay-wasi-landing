export interface EstadoHistorial {
  /** Ruta desde la que se llegó a esta página: es adonde lleva «Volver». */
  de?: string
  /** Paso del ingreso y cuántos pasos se avanzaron dentro de /login. */
  paso?: string
  n?: number
}

const actual = () => window.location.pathname + window.location.search
const avisar = () => window.dispatchEvent(new PopStateEvent('popstate'))

export const estadoHistorial = (): EstadoHistorial => (window.history.state ?? {}) as EstadoHistorial

export function navigate(to: string) {
  window.history.pushState({ de: actual() }, '', to)
  avisar()
}

/** Igual que navigate, pero «atrás» no regresa a la página que se deja (por ejemplo, el ingreso). */
export function reemplazar(to: string) {
  window.history.replaceState({}, '', to)
  avisar()
}
