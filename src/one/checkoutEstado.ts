// Estado guardado del checkout (localStorage). Aparte de CheckoutONEv2 para que la app no tenga que
// bajar todo el checkout solo para limpiarlo.
export const CHECKOUT_STATE_KEY = 'one_checkout_v2_state'

export function limpiarCheckoutState() {
  try { localStorage.removeItem(CHECKOUT_STATE_KEY) } catch { /* ok */ }
}
