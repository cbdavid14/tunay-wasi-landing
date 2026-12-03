import { useState, useEffect, useRef, useCallback } from 'react'
import { fetchPedidosByNegocio, fetchUsuario, getMuestrasByNegocio } from '../service'
import { demoFetchPedidosByNegocio, demoFetchUsuario } from '../demoService'
import type { PedidoONE, UsuarioONE } from '../types'

export interface ToastMsg { id: number; text: string; tipo: 'ok' | 'error' | 'info' }

export interface PortalNegocioContextValue {
  usuario: UsuarioONE | null
  pedidos: PedidoONE[]
  setPedidos: React.Dispatch<React.SetStateAction<PedidoONE[]>>
  carritoCount: number
  muestrasCount: number
  loading: boolean
  toasts: ToastMsg[]
  toast: (text: string, tipo?: 'ok' | 'error' | 'info') => void
  usuarioId: string
  isDemo: boolean
  recargar: () => void
}

const CARRITO_KEY = 'one_carrito_items'

function leerCarritoCount(): number {
  try {
    const stored = localStorage.getItem(CARRITO_KEY)
    if (stored) return (JSON.parse(stored) as unknown[]).length
  } catch { /* ok */ }
  return 0
}

export function usePortalNegocio(usuarioId: string, isDemo = false): PortalNegocioContextValue {
  const [usuario, setUsuario] = useState<UsuarioONE | null>(null)
  const [pedidos, setPedidos] = useState<PedidoONE[]>([])
  const [carritoCount, setCarritoCount] = useState(leerCarritoCount)
  const [muestrasCount, setMuestrasCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [toasts, setToasts] = useState<ToastMsg[]>([])
  const toastCounter = useRef(0)

  function toast(text: string, tipo: 'ok' | 'error' | 'info' = 'ok') {
    const id = Date.now() + (++toastCounter.current)
    setToasts(prev => [...prev, { id, text, tipo }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const [data, u] = await Promise.all([
        isDemo ? demoFetchPedidosByNegocio(usuarioId) : fetchPedidosByNegocio(usuarioId),
        isDemo ? demoFetchUsuario(usuarioId) : fetchUsuario(usuarioId),
      ])
      setPedidos(data)
      if (u) setUsuario(u)
      if (!isDemo) {
        getMuestrasByNegocio(usuarioId)
          .then(ms => setMuestrasCount(ms.filter(m => ['solicitada', 'preparando', 'enviada', 'recibida'].includes((m as any).estado)).length))
          .catch(() => {})
      }
    } catch (e) {
      console.error('[usePortalNegocio] Error al cargar:', e)
      toast('No se pudo cargar el portal.', 'error')
    } finally {
      setLoading(false)
    }
  }, [usuarioId, isDemo])

  useEffect(() => { cargar() }, [cargar])

  // Sincronizar conteo del carrito con localStorage
  useEffect(() => {
    const sync = () => setCarritoCount(leerCarritoCount())
    window.addEventListener('one_carrito_changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('one_carrito_changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  return { usuario, pedidos, setPedidos, carritoCount, muestrasCount, loading, toasts, toast, usuarioId, isDemo, recargar: cargar }
}
