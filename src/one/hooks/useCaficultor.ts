import { useState, useEffect } from 'react'
import { estadoCaficultor, type EstadoCuenta } from '../estadoCuenta'
import { auth, db } from '@/shared/firebase'
import { ponerFichaAlDia } from '../fichas'
import { doc, getDoc } from 'firebase/firestore'
import {
  fetchPedidosByCaficultor, fetchProductosByCaficultor, fetchCaficultor,
  fetchCalificacionesByCaficultor,
  fetchUsuario, getMuestrasByCaficultor,
} from '../service'
import {
  demoFetchPedidosByCaficultor, demoFetchProductosByCaficultorLive,
  demoFetchCaficultor,
} from '../demoService'
import type {
  PedidoONE, ProductoONE, CaficultorONE, CalificacionCaficultor,
  PagoCaficultorONE, UsuarioONE,
} from '../types'
import type { Muestra } from '../types'

/** Datos fiscales del caficultor (one_usuarios). Incluye la habilitación de tostado (TRIB-01). */
export type PerfilFiscalCaficultor = Pick<NonNullable<UsuarioONE['caficultor']>,
  'dni' | 'tipoRegistroCaficultor' | 'ruc' | 'rucCooperativa' | 'tostadoValidationStatus' | 'habilitacionTostado'>

export interface ToastMsg { id: string; text: string; tipo: 'ok' | 'error' | 'info' }

export interface CaficultorContextValue {
  caficultor: CaficultorONE | null
  setCaficultor: React.Dispatch<React.SetStateAction<CaficultorONE | null>>
  estadoKyc: 'PENDING_REVIEW' | 'ACTIVO' | 'RECHAZADO' | null
  setEstadoKyc: React.Dispatch<React.SetStateAction<'PENDING_REVIEW' | 'ACTIVO' | 'RECHAZADO' | null>>
  /** Qué se le dice de su cuenta: faltan datos, en revisión, aprobada u observada. null en demo o si no se pudo leer. */
  estadoCuenta: EstadoCuenta | null
  perfilFiscal: PerfilFiscalCaficultor | null
  setPerfilFiscal: React.Dispatch<React.SetStateAction<PerfilFiscalCaficultor | null>>
  pedidos: PedidoONE[]
  setPedidos: React.Dispatch<React.SetStateAction<PedidoONE[]>>
  productos: ProductoONE[]
  setProductos: React.Dispatch<React.SetStateAction<ProductoONE[]>>
  calificaciones: CalificacionCaficultor[]
  muestras: Muestra[]
  setMuestras: React.Dispatch<React.SetStateAction<Muestra[]>>
  pagos: PagoCaficultorONE[]
  setPagos: React.Dispatch<React.SetStateAction<PagoCaficultorONE[]>>
  loading: boolean
  toasts: ToastMsg[]
  preciosPergamino: { pergaminoSolKg: number } | null
  toast: (text: string, tipo?: 'ok' | 'error' | 'info') => void
  caficultorId: string
  isDemo: boolean
}

export function useCaficultor(caficultorId: string, isDemo = false, slim = false): CaficultorContextValue {
  const [caficultor, setCaficultor] = useState<CaficultorONE | null>(null)
  const [perfilFiscal, setPerfilFiscal] = useState<PerfilFiscalCaficultor | null>(null)
  const [estadoKyc, setEstadoKyc] = useState<'PENDING_REVIEW' | 'ACTIVO' | 'RECHAZADO' | null>(null)
  const [estadoCuenta, setEstadoCuenta] = useState<EstadoCuenta | null>(null)
  const [pedidos, setPedidos] = useState<PedidoONE[]>([])
  const [productos, setProductos] = useState<ProductoONE[]>([])
  const [calificaciones, setCalificaciones] = useState<CalificacionCaficultor[]>([])
  const [muestras, setMuestras] = useState<Muestra[]>([])
  const [pagos, setPagos] = useState<PagoCaficultorONE[]>([])
  const [loading, setLoading] = useState(true)
  const [toasts, setToasts] = useState<ToastMsg[]>([])
  const [preciosPergamino, setPreciosPergamino] = useState<{ pergaminoSolKg: number } | null>(null)

  function toast(text: string, tipo: 'ok' | 'error' | 'info' = 'ok') {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts(prev => [...prev, { id, text, tipo }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }

  useEffect(() => {
    if (!isDemo && auth.currentUser?.uid === caficultorId) ponerFichaAlDia(caficultorId)
    async function cargar() {
      try {
        if (slim && !isDemo) {
          // Modo ligero: solo caficultor + usuario (para formularios que no necesitan pedidos/productos)
          const [cafic, usuario] = await Promise.all([
            fetchCaficultor(caficultorId),
            fetchUsuario(caficultorId).catch(() => null),
          ])
          setCaficultor(cafic)
          if (usuario) {
            const kyc = usuario.estadoKyc
              ?? (usuario.caficultor && !usuario.caficultor.activo ? 'PENDING_REVIEW' : null)
            setEstadoKyc(kyc)
            setEstadoCuenta(estadoCaficultor(usuario))
            setPerfilFiscal({
              dni: usuario.caficultor?.dni,
              tipoRegistroCaficultor: usuario.caficultor?.tipoRegistroCaficultor,
              ruc: usuario.caficultor?.ruc,
              rucCooperativa: usuario.caficultor?.rucCooperativa,
              tostadoValidationStatus: usuario.caficultor?.tostadoValidationStatus,
              habilitacionTostado: usuario.caficultor?.habilitacionTostado,
            })
          }
          return
        }
        const [cafic, peds, prods, usuario, cals, mues] = await Promise.all([
          isDemo ? demoFetchCaficultor(caficultorId) : fetchCaficultor(caficultorId),
          isDemo ? demoFetchPedidosByCaficultor(caficultorId) : fetchPedidosByCaficultor(caficultorId).catch((e) => {
            console.error('fetchPedidosByCaficultor', e)
            toast('No se pudieron cargar tus ventas', 'error')
            return [] as Awaited<ReturnType<typeof fetchPedidosByCaficultor>>
          }),
          isDemo ? demoFetchProductosByCaficultorLive(caficultorId) : fetchProductosByCaficultor(caficultorId),
          isDemo ? Promise.resolve(null) : fetchUsuario(caficultorId).catch(() => null),
          isDemo ? Promise.resolve([]) : fetchCalificacionesByCaficultor(caficultorId).catch(() => []),
          isDemo ? Promise.resolve([]) : getMuestrasByCaficultor(caficultorId).catch(() => []),
        ])
        setCaficultor(cafic)
        setPedidos(peds)
        setProductos(prods)
        setCalificaciones(cals as Awaited<ReturnType<typeof fetchCalificacionesByCaficultor>>)
        setMuestras(mues as Muestra[])
        if (!isDemo && usuario) {
          // Si el seller no tiene estadoKyc explícito y caficultor.activo=false → PENDING_REVIEW
          const kyc = usuario.estadoKyc
            ?? (usuario.caficultor && !usuario.caficultor.activo ? 'PENDING_REVIEW' : null)
          setEstadoKyc(kyc)
          setEstadoCuenta(estadoCaficultor(usuario))
          setPerfilFiscal({
            dni: usuario.caficultor?.dni,
            tipoRegistroCaficultor: usuario.caficultor?.tipoRegistroCaficultor,
            ruc: usuario.caficultor?.ruc,
            rucCooperativa: usuario.caficultor?.rucCooperativa,
            tostadoValidationStatus: usuario.caficultor?.tostadoValidationStatus,
            habilitacionTostado: usuario.caficultor?.habilitacionTostado,
          })
        }
      } catch (e) {
        toast('Error al cargar datos', 'error')
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    cargar()
  }, [caficultorId, isDemo, slim]) // eslint-disable-line react-hooks/exhaustive-deps

  // Precio del día para el sidebar
  useEffect(() => {
    getDoc(doc(db, 'configuration', 'precios'))
      .then(snap => { if (snap.exists()) setPreciosPergamino(snap.data() as { pergaminoSolKg: number }) })
      .catch(() => {})
  }, [])

  return {
    caficultor, setCaficultor,
    estadoKyc, setEstadoKyc,
    estadoCuenta,
    perfilFiscal, setPerfilFiscal,
    pedidos, setPedidos,
    productos, setProductos,
    calificaciones,
    muestras, setMuestras,
    pagos, setPagos,
    loading,
    toasts,
    preciosPergamino,
    toast,
    caficultorId,
    isDemo,
  }
}
