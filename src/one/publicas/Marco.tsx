// Encabezado, «Volver», pie y piezas comunes de las páginas públicas.
// Mockup: tunay-wasi-docs/static/mockups/landing-captacion.js
import React, { useContext, useEffect, useRef, useState } from 'react'
import { estadoHistorial, navigate } from '@/router'
import { getStoredTheme, setTheme } from '@/shared/useTheme'
import type { Theme } from '@/shared/useTheme'
import { useEnEspera } from '../features'
import { irALogin, portalDeRol } from '../retorno'
import { CORREO, SesionPublica, enlaceCorreo, enlaceWhatsapp, tomarSaludo } from './sesion'
import './publicas.css'

const TEMAS: [Theme, string, string][] = [['cream', 'Crema', '#f4ece1'], ['dark', 'Verde', '#1d3228'], ['white', 'Blanco', '#ffffff']]
const MENU: [string, string][] = [['/', 'Catálogo'], ['/para-caficultores', 'Para caficultores'], ['/para-compradores', 'Para compradores'], ['/soporte', 'Soporte']]
/** Cómo se nombra cada página al volver: «← Volver a Soporte». */
const PAGINAS: Record<string, string> = {
  '/': 'al catálogo', '/para-caficultores': 'a Para caficultores', '/para-compradores': 'a Para compradores', '/soporte': 'a Soporte', '/docs': 'a Documentación',
  '/terminos': 'a Términos', '/contrato': 'al Contrato comprador', '/privacidad': 'a Privacidad', '/reclamaciones': 'al Libro de Reclamaciones', '/caficultores': 'a Caficultores',
}

/** Enlace interno: navega sin recargar y respeta abrir en otra pestaña. */
export const Ir: React.FC<React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }> = ({ href, onClick, ...p }) => (
  <a href={href} {...p} onClick={e => {
    onClick?.(e)
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return
    e.preventDefault()
    navigate(href)
  }} />
)
const Enlace: React.FC<{ href: string; children: React.ReactNode; onClick?: () => void }> = ({ href, children, onClick }) => (
  <Ir href={href} aria-current={window.location.pathname === href ? 'page' : undefined} onClick={onClick}>{children}</Ir>
)

const Temas: React.FC = () => {
  const [tema, setTema] = useState<Theme>(getStoredTheme)
  // El tema de la cuenta puede llegar después, y el encabezado y el menú deben marcar lo mismo
  useEffect(() => {
    const o = new MutationObserver(() => setTema(getStoredTheme()))
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => o.disconnect()
  }, [])
  return (
    <div className="temas" role="group" aria-label="Color de la página">
      {TEMAS.map(([k, n, c]) => (
        <button key={k} type="button" aria-label={n} title={n} aria-pressed={k === tema}
          onClick={() => { setTheme(k).catch(() => { /* queda en este navegador */ }); setTema(k) }}><i style={{ background: c }} /></button>
      ))}
    </div>
  )
}

const Marca: React.FC = () => <span className="tw-marca"><i className="tw-ave" aria-hidden="true" /><span>Tunay · <span className="wasi">Wasi</span></span></span>
const Logo: React.FC = () => <Ir className="logo" href="/" aria-label="Tunay Wasi, ir al catálogo"><Marca /></Ir>

/** Regresa a la página anterior nuestra, en el mismo punto. Sin página anterior, va al catálogo. */
export const Volver: React.FC = () => {
  const { de, n = 0 } = estadoHistorial()
  const ruta = de?.split('?')[0]
  const sirve = !!ruta && ruta !== '/login' && ruta !== '/registro'
  const nombre = ruta && (PAGINAS[ruta] ?? (ruta.startsWith('/docs/') ? PAGINAS['/docs'] : ruta.startsWith('/caficultor/') ? 'a la finca' : ''))
  return (
    <a className="volver" href={sirve ? de : '/'} onClick={e => {
      if (e.metaKey || e.ctrlKey) return
      e.preventDefault()
      if (sirve && window.history.length > 1 + n) window.history.go(-1 - n)
      else navigate(sirve ? de! : '/')
    }}>← {sirve ? `Volver ${nombre}`.trim() : 'Ir al catálogo'}</a>
  )
}

/** Botón para registrarse. Con sesión, lleva a la cuenta. */
export const BotonIngreso: React.FC<{ children: React.ReactNode; rol?: string; className?: string; style?: React.CSSProperties }> = ({ children, rol, className = 'cta', style }) => {
  const u = useContext(SesionPublica)
  const espera = useEnEspera()
  return (
    <button type="button" className={className} style={style} onClick={e => { e.stopPropagation(); u?.rol ? navigate(portalDeRol(u.rol)) : irALogin({ rol }) }}>
      {u?.rol ? (espera && u.rol !== 'admin' ? 'Ver mi registro' : 'Ver mi cuenta') : children}
    </button>
  )
}

const Saludo: React.FC = () => {
  const [texto, setTexto] = useState<string | null>(null)
  useEffect(() => { const t = tomarSaludo(); if (t) setTexto(t) }, [])
  useEffect(() => { if (!texto) return; const id = setTimeout(() => setTexto(null), 5000); return () => clearTimeout(id) }, [texto])
  return texto ? <div className="aviso-l" role="status">{texto}</div> : null
}

interface Props {
  /** Botón propio de la página: [texto, rol]. Solo se ve sin sesión. */
  accion?: [string, string]
  /** Páginas a las que se entra un momento y se regresa. */
  volver?: boolean
  /** Ingreso y espera: sin menú ni pie, para no distraer. */
  corto?: boolean
  children: React.ReactNode
}

export const Marco: React.FC<Props> = ({ accion, volver, corto, children }) => {
  const u = useContext(SesionPublica)
  const espera = useEnEspera()
  const [abierto, setAbierto] = useState(false)
  const tope = useRef<HTMLDivElement>(null)
  const mas = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (!window.location.hash) window.scrollTo(0, 0) }, [])
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: MouseEvent) => { if (!tope.current?.contains(e.target as Node)) setAbierto(false) }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); mas.current?.focus() } }
    document.addEventListener('click', fuera); document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('click', fuera); document.removeEventListener('keydown', tecla) }
  }, [abierto])

  if (corto) return (
    <div className="pub">
      <div className="tope"><nav className="nav-l corto" aria-label="Principal"><Logo /><Temas /></nav></div>
      {volver && <Volver />}
      <main>{children}</main>
    </div>
  )
  const propio = (cl: string) => accion && !u?.rol && <button type="button" className={cl} onClick={() => irALogin({ rol: accion[1] })}>{accion[0]}</button>
  return (
    <div className="pub">
      <div className="tope" ref={tope}>
        <nav className="nav-l" aria-label="Principal">
          <Logo />
          {MENU.map(([h, t]) => <Enlace key={h} href={h}>{t}</Enlace>)}
          <Temas />
          <button type="button" className="cta lin" onClick={() => u?.rol ? navigate(portalDeRol(u.rol)) : irALogin()}>{!u?.rol ? 'Ingresar' : espera && u.rol !== 'admin' ? 'Mi registro' : 'Mi cuenta'}</button>
          {propio('cta')}
          <button type="button" className="mas" ref={mas} aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={abierto} aria-controls="menuM" onClick={() => setAbierto(a => !a)}>{abierto ? '✕' : '☰'}</button>
        </nav>
        <div className={`menu-m${abierto ? ' on' : ''}`} id="menuM">
          {propio('men-b')}
          {MENU.map(([h, t]) => <Enlace key={h} href={h} onClick={() => setAbierto(false)}>{t}</Enlace>)}
          <div className="tema-m"><span>Color de la página</span><Temas /></div>
        </div>
      </div>
      {volver && <Volver />}
      <main>{children}</main>
      <footer className="pie">
        <div className="cols">
          <div><span className="logo"><Marca /></span><p>Operado por ALPASO LIVE COMMERCE S.A.C.<br />RUC 20615431631<br />Conectamos a caficultores y compradores. No vendemos café directamente.</p></div>
          <div><b>Plataforma</b><Enlace href="/">Catálogo</Enlace><Enlace href="/para-caficultores">Para caficultores</Enlace><Enlace href="/para-compradores">Para compradores</Enlace><Enlace href="/soporte">Soporte y FAQ</Enlace><Enlace href="/docs">Documentación</Enlace></div>
          <div><b>Legal</b><Enlace href="/terminos">Términos y Condiciones</Enlace><Enlace href="/contrato">Contrato comprador</Enlace><Enlace href="/privacidad">Privacidad de datos</Enlace><Enlace href="/reclamaciones">📋 Libro de Reclamaciones</Enlace></div>
          <div><b>Contacto</b><a href={enlaceWhatsapp()} target="_blank" rel="noopener noreferrer">WhatsApp +51 905 933 391</a><a href={enlaceCorreo()}>{CORREO}</a><p>Cal. El Greco 223 Dpto. 302, San Borja, Lima</p></div>
        </div>
        <p className="fin-p">© 2026 ALPASO LIVE COMMERCE S.A.C. · tunaywasi.com · Hecho en Perú</p>
      </footer>
      <Saludo />
    </div>
  )
}

/** Ventana de una página pública. Se cierra con Escape, la ✕ o tocando fuera. */
export const Ventana: React.FC<{ titulo: string; onCerrar: () => void; className?: string; children: React.ReactNode }> = ({ titulo, onCerrar, className = '', children }) => {
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => { const v = d.current; v?.showModal(); return () => v?.close() }, [])
  return (
    <dialog ref={d} className={`pan ${className}`} aria-label={titulo} onCancel={e => { e.preventDefault(); onCerrar() }} onClick={e => { if (e.target === d.current) onCerrar() }}>
      <button type="button" className="x-p" aria-label="Cerrar" onClick={onCerrar}>✕</button>
      {children}
    </dialog>
  )
}

/** Página con índice que marca la sección que se está leyendo. */
export const ConIndice: React.FC<{ cabecera: React.ReactNode; secciones: [string, string, React.ReactNode][] }> = ({ cabecera, secciones }) => {
  const [actual, setActual] = useState(() => secciones.some(s => s[0] === window.location.hash.slice(1)) ? window.location.hash.slice(1) : secciones[0][0])
  const ids = secciones.map(s => s[0]).join()
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
    const lista = ids.split(',')
    const mirar = () => {
      let y = lista[0]
      for (const id of lista) { const s = document.getElementById(id); if (s && s.getBoundingClientRect().top < 210) y = id }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) y = lista[lista.length - 1]
      setActual(y)
    }
    window.addEventListener('scroll', mirar, { passive: true })
    return () => window.removeEventListener('scroll', mirar)
  }, [ids])
  // El índice no llena el historial: así «Volver» sale de la página al primer toque
  const ir = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: 'auto' }); window.history.replaceState(window.history.state, '', `#${id}`) }
  return (
    <>
      <header className="cab">{cabecera}</header>
      <div className="ir-a"><select aria-label="Ir a una sección" value={actual} onChange={e => ir(e.target.value)}>{secciones.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select></div>
      <div className="dos-c">
        <nav className="indice" aria-label="Contenido"><b>Contenido</b>{secciones.map(([id, t]) => <a key={id} href={`#${id}`} aria-current={id === actual || undefined} onClick={e => { e.preventDefault(); ir(id) }}>{t}</a>)}</nav>
        <div className="txt-l">{secciones.map(([id, t, h]) => <section key={id} id={id}><h3>{t}</h3>{h}</section>)}</div>
      </div>
    </>
  )
}

export const Preguntas: React.FC<{ lista: [string, React.ReactNode][] }> = ({ lista }) => <>{lista.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</>
