import { useState } from 'react'
import { useCaficultorContext } from './CafLayout'
import { cambiarEstadoLote, reponerStockLote } from '../../../service'
import type { ProductoONE, StatusProductoONE } from '../../../types'

/**
 * Acciones del caficultor sobre un lote: pausar, reactivar y reponer stock.
 * Actualiza la lista del portal sin recargar y avisa con un toast.
 * En demo solo cambia el estado local.
 */
export function useLoteAcciones() {
  const { setProductos, toast, isDemo } = useCaficultorContext()
  const [ocupado, setOcupado] = useState<string | null>(null)

  function aplicar(id: string, cambios: Partial<ProductoONE>) {
    setProductos(prev => prev.map(p => (p.id === id ? { ...p, ...cambios } : p)))
  }

  function libreDe(p: ProductoONE) {
    return (p.kgDisponibles ?? 0) - (p.kgReservados ?? 0)
  }

  async function cambiarEstado(p: ProductoONE, accion: 'pausar' | 'reactivar') {
    if (ocupado) return
    setOcupado(p.id)
    try {
      const status: StatusProductoONE = isDemo
        ? (accion === 'pausar' ? 'pausado' : (libreDe(p) > 0 ? 'activo' : 'agotado'))
        : await cambiarEstadoLote(p, accion)
      aplicar(p.id, { status })
      if (accion === 'pausar') toast('Lote pausado. Ya no aparece en el catálogo.', 'ok')
      else if (status === 'activo') toast('Lote reactivado. Ya aparece en el catálogo.', 'ok')
      else toast('El lote no tiene stock libre: quedó como agotado. Repón stock para venderlo.', 'info')
    } catch {
      toast('No se pudo cambiar el estado del lote. Intenta de nuevo.', 'error')
    } finally {
      setOcupado(null)
    }
  }

  async function reponerStock(p: ProductoONE, kgTexto: string) {
    if (ocupado) return
    const kg = Number(kgTexto.replace(',', '.'))
    if (!Number.isFinite(kg) || kg <= 0) { toast('Ingresa los kg disponibles', 'error'); return }
    setOcupado(p.id)
    try {
      const status: StatusProductoONE = isDemo
        ? (kg - (p.kgReservados ?? 0) > 0 ? 'activo' : 'agotado')
        : await reponerStockLote(p, kg)
      aplicar(p.id, { kgDisponibles: kg, status })
      toast(status === 'activo' ? 'Stock actualizado. El lote volvió al catálogo.' : 'Stock actualizado, pero todo está reservado.', 'ok')
    } catch {
      toast('No se pudo actualizar el stock. Intenta de nuevo.', 'error')
    } finally {
      setOcupado(null)
    }
  }

  return { cambiarEstado, reponerStock, ocupado }
}
