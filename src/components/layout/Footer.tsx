import { navigate } from '@/router'
import { marcarOrigenOnboarding } from '@/one/onboarding'
import { NavIcon } from '@/shared/NavIcon'
import { useContext } from 'react'
import { SesionPublica } from '@/one/publicas/sesion'
import { CUPOS_CAFICULTORES, useEnLista, useFeatures } from '@/one/features'
import { cuposLibres, useLandingCifras } from '@/one/landingCifras'
import { portalDeRol } from '@/one/retorno'

const CHECK_SVG = (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#8faf8a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const LOCK_SVG = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c96e4b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
const DOC_SVG = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8faf8a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14,2 14,8 20,8" /><polyline points="9,15 11,17 15,13" />
  </svg>
);
const TRUCK_SVG = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="3" width="15" height="13" /><polygon points="16,8 20,8 23,11 23,16 16,16 16,8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
  </svg>
);
const SHIELD_SVG = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c08030" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);
const WA_SVG = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);
const EMAIL_SVG = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
  </svg>
);
const PIN_SVG = (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: 2, flexShrink: 0 }}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
  </svg>
);
const PLAY_SVG = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="#3ddc84">
    <path d="M17.523 0l-5.52 5.521L6.48 0H3l9 9 9-9h-3.477zm0 24l-5.52-5.521L6.48 24H3l9-9 9 9h-3.477zM0 6.477L5.521 12 0 17.523V6.477zm24 0v11.046L18.479 12 24 6.477z" />
  </svg>
);
const SSL_SVG = (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
const ESCROW_SVG = (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

// ── Fondo del footer respeta el tema ──────────────────────────────────────
// En cream: fondo claro cálido sobre la página oscura
// En dark/white: fondo oscuro (sección inversa)
// Usamos la misma lógica del mockup con footer-bg via clase tw-footer

/** `corto`: dentro de los portales solo queda ayuda, legal y la línea final. */
export default function Footer({ corto = false }: { corto?: boolean }) {
  const rol = useContext(SesionPublica)?.rol
  const lista = useEnLista()
  const { b2b } = useFeatures()
  const libres = cuposLibres(useLandingCifras())
  // Mockup: tunay-wasi-docs/static/mockups/screens/simulador-home.html (pintarTarjetas)
  const arriba = (hacer: () => void) => () => { marcarOrigenOnboarding('footer'); hacer(); window.scrollTo({ top: 0 }) }
  const mio = (r: string) => rol === r
  const tarjetas = [
    { para: 'Para consumidores', clase: ' tw-footer-cta-card--persona', color: 'var(--pie-terra)', titulo: 'Café para tu casa', boton: 'tw-footer-btn--primary',
      ...(mio('buyer_b2c') ? { sub: 'Conoce las fincas y elige tu próximo café.', texto: 'Ver el catálogo', ir: arriba(() => navigate('/')) }
        : { sub: lista ? 'Abriremos las compras pronto. Mientras tanto, pide tu guía gratis para preparar café en casa.' : 'Guardamos tu pago hasta que lo recibas. Además, guía gratis para preparar café en casa.', texto: 'Quiero comprar para mí', ir: arriba(() => navigate('/para-compradores?para=b2c')) }) },
    ...(b2b || mio('buyer_b2b') ? [{ para: 'Para empresas', clase: ' tw-footer-cta-card--empresa', color: 'var(--pie-verde)', titulo: 'Café por kilo para tu negocio', boton: 'tw-footer-btn--outline-sage',
      ...(mio('buyer_b2b') ? { sub: 'Revisa tus pedidos y tu cuenta de empresa.', texto: 'Ir a mi portal', ir: arriba(() => navigate(portalDeRol('buyer_b2b'))) }
        : { sub: lista ? 'Abriremos las compras pronto. Mientras tanto, pide tu plantilla gratis para calcular tus costos.' : 'Con factura y RUC validado. Además, plantilla gratis para calcular tus costos.', texto: 'Quiero comprar para mi negocio', ir: arriba(() => navigate('/para-compradores?para=b2b')) }) }] : []),
    { para: 'Para caficultores', clase: '', color: '', titulo: 'Vende directo, sin comisión en esta etapa', boton: 'tw-footer-btn--outline',
      ...(mio('seller') ? { sub: 'Pon tu precio y los pesos que vendes.', texto: 'Ir a mi portal', ir: arriba(() => navigate(portalDeRol('seller'))) }
        : { sub: libres === null ? 'Tú pones el precio. Además, guía gratis para llevar tu café a concursos.' : libres ? `${libres === 1 ? 'Queda 1' : `Quedan ${libres}`} de ${CUPOS_CAFICULTORES} cupos. Además, guía gratis para llevar tu café a concursos.` : 'Los primeros cupos están completos. Te avisamos cuando abra la segunda etapa.',
          texto: libres === 0 ? 'Anotarme para la segunda etapa' : libres === null ? 'Quiero vender mi café' : 'Quiero mi cupo', ir: arriba(() => navigate('/para-caficultores')) }) },
  ]
  return (
    <footer className="tw-footer">

      {!corto && <>
      {/* ── Banda garantías ───────────────────────────────────────────── */}
      <div className="tw-footer-guarantees">
        <div className="tw-footer-inner">
          <div className="tw-footer-grid4">
            {[
              { svg: LOCK_SVG,  bg: 'rgba(201,110,75,.12)',  border: 'rgba(201,110,75,.25)',  title: 'Pago 100% seguro',           sub: 'Tu dinero queda retenido hasta confirmar la entrega. Nunca va directo al productor.' },
              { svg: DOC_SVG,   bg: 'rgba(143,175,138,.1)',  border: 'rgba(143,175,138,.25)', title: 'Evidencia documental verificada', sub: 'Cada lote tiene nivel Sin verificar · Verificado · Verificado+ según documentos revisados por nuestro equipo.' },
              { svg: TRUCK_SVG, bg: 'rgba(59,130,246,.1)',   border: 'rgba(59,130,246,.22)',  title: 'Envío rastreado con guía',        sub: 'Despacho en ≤48h. Courier registrado en plataforma. Shalom · Olva · Hub Lima.' },
              { svg: SHIELD_SVG,bg: 'rgba(192,128,48,.1)',   border: 'rgba(192,128,48,.22)',  title: 'Reclamo en 48h · Libro digital',  sub: '72h (negocios) · 48h (persona) desde la entrega. Libro de Reclamaciones digital (Ley 32495).' },
            ].map(({ svg, bg, border, title, sub }) => (
              <div key={title} className="tw-footer-guarantee-card">
                <div className="tw-footer-guarantee-ico" style={{ background: bg, border: `1px solid ${border}` }}>{svg}</div>
                <div>
                  <div className="tw-footer-guarantee-title">{title}</div>
                  <div className="tw-footer-guarantee-sub">{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── CTA central ───────────────────────────────────────────────── */}
      <div className="tw-footer-cta-band">
        <div className="tw-footer-inner">
          <div className="tw-footer-cta-grid">
            {tarjetas.map(x => (
              <div key={x.para} className={`tw-footer-cta-card${x.clase}`}>
                <div className="tw-footer-cta-label" style={x.color ? { color: x.color } : undefined}>{x.para}</div>
                <div className="tw-footer-cta-title">{x.titulo}</div>
                <div className="tw-footer-cta-sub">{x.sub}</div>
                <button className={`tw-footer-btn ${x.boton}`} onClick={x.ir}>{x.texto} →</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      </>}

      {/* ── Columnas ──────────────────────────────────────────────────── */}
      <div className="tw-footer-cols-band">
        <div className="tw-footer-inner">
          {corto ? (
          <nav className="tw-footer-corto" aria-label="Ayuda y legal">
            <a href="https://wa.me/51905933391" target="_blank" rel="noopener noreferrer" className="tw-footer-link">{WA_SVG} +51 905 933 391</a>
            {[
              { label: 'Soporte y FAQ', href: '/soporte' },
              { label: 'Documentación', href: '/docs' },
              { label: '📋 Libro de Reclamaciones', href: '/reclamaciones' },
            ].map(({ label, href }) => (
              <a key={href} href={href} className="tw-footer-link" onClick={(ev) => { ev.preventDefault(); navigate(href); window.scrollTo({ top: 0 }) }}>{label}</a>
            ))}
          </nav>
          ) : (
          <div className="tw-footer-cols-grid">

            {/* Col 1: Brand */}
            <div>
              <div className="tw-footer-brand-name">Tunay · Wasi</div>
              <div className="tw-footer-brand-sub">
                Operado por <strong>ALPASO LIVE COMMERCE S.A.C.</strong> · RUC 20615431631
              </div>
              <div className="tw-footer-checks">
                {[
                  'Empresa peruana · San Borja, Lima',
                  'Inscrita en SUNAT · activa',
                  'No somos vendedor directo del café',
                ].map(t => (
                  <div key={t} className="tw-footer-check-row">{CHECK_SVG}{t}</div>
                ))}
              </div>
              <a
                href="https://play.google.com/store"
                className="tw-footer-play-btn"
                onClick={(e) => e.preventDefault()}
              >
                {PLAY_SVG}
                <div>
                  <div className="tw-footer-play-pre">Próximamente en</div>
                  <div className="tw-footer-play-name">Google Play</div>
                </div>
              </a>
            </div>

            {/* Col 2: Plataforma */}
            <div>
              <div className="tw-footer-col-title">Plataforma</div>
              <div className="tw-footer-col-links">
                {[
                  { icon: <NavIcon name="coffee" size={12} />, label: 'Catálogo público',   href: '/',                  hover: 'var(--tw-terra)' },
                  { icon: <NavIcon name="plant" size={12} />,  label: 'Para caficultores',  href: '/para-caficultores', hover: 'var(--tw-sage)'  },
                  { icon: <NavIcon name="store" size={12} />,  label: 'Para compradores',   href: '/para-compradores',   hover: 'var(--tw-terra)' },
                  { icon: <NavIcon name="chat" size={12} />,   label: 'Soporte y FAQ',      href: '/soporte',           hover: null              },
                  { icon: <NavIcon name="book" size={12} />,   label: 'Documentación',      href: '/docs',              hover: null              },
                ].map(({ icon, label, href, hover }) => (
                  <a key={label} href={href} className="tw-footer-link"
                    onClick={(e) => { e.preventDefault(); navigate(href); window.scrollTo({ top: 0 }); }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = hover ?? 'var(--tw-footer-text)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = 'var(--tw-footer-text-muted)'; }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle', marginRight: 4 }}>{icon}</span>{label}
                  </a>
                ))}
              </div>
            </div>

            {/* Col 3: Legal */}
            <div>
              <div className="tw-footer-col-title">Legal</div>
              <div className="tw-footer-col-links">
                {[
                  { label: 'Términos y Condiciones',    href: '/terminos'       },
                  { label: 'Contrato comprador',         href: '/contrato'       },
                  { label: 'Privacidad de datos',        href: '/privacidad'     },
                  { label: '📋 Libro de Reclamaciones',  href: '/reclamaciones', terra: true },
                ].map(({ label, href, terra }) => (
                  <a key={label} href={href} className={'tw-footer-link' + (terra ? ' tw-footer-link--terra' : '')}
                    onClick={(e) => { e.preventDefault(); navigate(href); window.scrollTo({ top: 0 }); }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = terra ? 'var(--tw-terra)' : 'var(--tw-footer-text)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLAnchorElement).style.color = terra ? 'var(--tw-terra)' : 'var(--tw-footer-text-muted)'; }}>
                    {label}
                  </a>
                ))}
                <div className="tw-footer-law-note">Ley 29571 · Ley 32495<br />D.Leg. 1729 · Lima, Perú</div>
              </div>
            </div>

            {/* Col 4: Contacto */}
            <div>
              <div className="tw-footer-col-title">Contacto</div>
              <div className="tw-footer-col-links">
                <a
                  href="https://wa.me/51905933391"
                  className="tw-footer-wa-btn"
                  target="_blank" rel="noopener noreferrer"
                >
                  {WA_SVG}
                  <div>
                    <div className="tw-footer-wa-num">+51 905 933 391</div>
                    <div className="tw-footer-wa-sub">WhatsApp · soporte</div>
                  </div>
                </a>
                <a href="mailto:tunaywasi@gmail.com" className="tw-footer-email-link">
                  {EMAIL_SVG}tunaywasi@gmail.com
                </a>
                <div className="tw-footer-address">
                  {PIN_SVG}
                  <span>Cal. El Greco 223 Dpto. 302<br />San Borja, Lima, Perú</span>
                </div>
                <div>
                  <div className="tw-footer-social-label">Síguenos</div>
                  <div className="tw-footer-social-row">
                    {[
                      { icon: '📸', href: 'https://www.instagram.com/tunay_wasi/', title: 'Instagram' },
                      { icon: '🎵', href: 'https://www.tiktok.com/@tunaywasi7',   title: 'TikTok'    },
                    ].map(({ icon, href, title }) => (
                      <a key={title} href={href} target="_blank" rel="noopener noreferrer"
                        className="tw-footer-social-btn" title={title}>{icon}</a>
                    ))}
                  </div>
                </div>
              </div>
            </div>

          </div>
          )}

          {/* Bottom bar */}
          <div className="tw-footer-bottom">
            <div className="tw-footer-bottom-left">
              <span>© 2026 ALPASO LIVE COMMERCE S.A.C. · RUC 20615431631</span>
              <span className="tw-footer-bottom-sep">|</span>
              <span>tunaywasi.com</span>
              <span className="tw-footer-bottom-sep">|</span>
              <a href="/terminos" className="tw-footer-bottom-link">Términos</a>
              <a href="/privacidad" className="tw-footer-bottom-link">Privacidad</a>
            </div>
            {!corto && <div className="tw-footer-bottom-right">
              {[
                { svg: SSL_SVG,    label: 'SSL'              },
                { icon: '🇵🇪',     label: 'Hecho en Perú'    },
                { svg: ESCROW_SVG, label: 'Pago protegido' },
                { label: 'Fase beta · 0% comisión'           },
              ].map(({ svg, icon, label }) => (
                <div key={label} className="tw-footer-badge">
                  {svg}{icon && <span style={{ fontSize: 12 }}>{icon}</span>}
                  <span>{label}</span>
                </div>
              ))}
            </div>}
          </div>
        </div>
      </div>

      <style>{`
        .tw-footer-corto { display: flex; flex-wrap: wrap; gap: 10px 22px; align-items: center; margin-bottom: 14px; }
        .tw-footer-corto a { display: inline-flex; align-items: center; gap: 6px; }
        /* ── Footer design-token bridge — referencias a tokens globales ── */
        :root {
          --tw-footer-bg:          var(--tw-bg);
          --tw-footer-bg2:         var(--tw-bg-alt);
          --tw-footer-border:      var(--tw-border);
          --tw-footer-text:        var(--tw-text);
          --tw-footer-text-muted:  var(--tw-text-muted);
          --tw-footer-card:        var(--tw-card);
          --tw-footer-card-border: var(--tw-border);
        }
        /* Dark: footer negro */
        [data-theme="dark"] {
          --tw-footer-bg:          #0a0a0a;
          --tw-footer-bg2:         #000000;
          --tw-footer-border:      rgba(255,255,255,0.08);
          --tw-footer-card:        #141414;
          --tw-footer-card-border: rgba(255,255,255,0.08);
        }

        /* ── Layout ─────────────────────────────────────────────────── */
        .tw-footer {
          background: linear-gradient(180deg, var(--tw-footer-bg) 0%, var(--tw-footer-bg2) 100%);
          border-top: 1px solid var(--tw-footer-border);
          overflow: hidden;
          color: var(--tw-footer-text);
        }
        .tw-footer-inner     { max-width: 1380px; margin: 0 auto; padding: 0 18px; }
        .tw-footer-guarantees{ border-bottom: 1px solid var(--tw-footer-border); padding: 20px 0; }
        .tw-footer-grid4     { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 14px; }
        .tw-footer-guarantee-card {
          display: flex; align-items: flex-start; gap: 10px;
          padding: 13px 14px; border-radius: 10px;
          background: var(--tw-footer-card); border: 1px solid var(--tw-footer-card-border);
        }
        .tw-footer-guarantee-ico {
          width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0; margin-top: 1px;
          display: flex; align-items: center; justify-content: center;
        }
        .tw-footer-guarantee-title { font-size: 12px; font-weight: 700; color: var(--tw-footer-text); line-height: 1.3; margin-bottom: 2px; }
        .tw-footer-guarantee-sub   { font-size: 12px;  color: var(--tw-footer-text-muted); line-height: 1.5; }

        /* CTA band */
        .tw-footer-cta-band  { border-bottom: 1px solid var(--tw-footer-border); padding: 26px 0; background: linear-gradient(135deg,rgba(201,110,75,.04),rgba(143,175,138,.02)); }
        .tw-footer-cta-grid  { display: flex; align-items: stretch; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
        .tw-footer-cta-card  { flex: 1; min-width: 0; padding: 16px 18px; border-radius: 12px; background: var(--tw-footer-card); border: 1px solid var(--tw-footer-card-border); }
        .tw-footer-cta-card--empresa { border-color: rgba(143,175,138,.2); }
        :root { --pie-terra: #a34c2c; --pie-verde: #4b6b47; }
        [data-theme="dark"] { --pie-terra: var(--tw-terra); --pie-verde: var(--tw-sage); }
        .tw-footer-cta-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; margin-bottom: 5px; color: var(--tw-footer-text-muted); }
        .tw-footer-cta-title { font-family: var(--tw-font-display); font-size: 15px; font-weight: 700; color: var(--tw-footer-text); margin-bottom: 3px; }
        .tw-footer-cta-sub   { font-size: 12px; color: var(--tw-footer-text-muted); margin-bottom: 10px; }
        .tw-footer-btn       { padding: 8px 16px; border-radius: 7px; font-size: 12px; font-weight: 700; cursor: pointer; font-family: var(--tw-font-body); transition: opacity .15s; border: none; }
        .tw-footer-btn--primary      { background: #b85c3a; color: #fff; }
        .tw-footer-btn--primary:hover{ opacity: .85; }
        .tw-footer-btn--outline-sage { background: transparent; color: var(--pie-verde); border: 1.5px solid rgba(143,175,138,.4); }
        .tw-footer-btn--outline-sage:hover { border-color: var(--tw-sage); }
        .tw-footer-btn--outline      { background: transparent; color: var(--tw-footer-text-muted); border: 1.5px solid var(--tw-footer-card-border); }

        /* Columns */
        .tw-footer-cols-band  { padding: 30px 0 24px; }
        .tw-footer-cols-grid  { display: grid; grid-template-columns: 1.8fr 1fr 1fr 1.3fr; gap: 28px; margin-bottom: 26px; min-width: 0; }
        .tw-footer-brand-name { font-family: var(--tw-font-display); font-size: 21px; font-weight: 700; color: var(--tw-footer-text); margin-bottom: 3px; letter-spacing: -.01em; }
        .tw-footer-brand-sub  { font-size: 12px; color: var(--tw-footer-text-muted); margin-bottom: 12px; line-height: 1.5; }
        .tw-footer-brand-sub strong { color: var(--tw-footer-text); }
        .tw-footer-checks     { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
        .tw-footer-check-row  { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--tw-footer-text-muted); }
        .tw-footer-play-btn   { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 8px; background: rgba(61,220,132,.06); border: 1px solid rgba(61,220,132,.2); text-decoration: none; transition: border-color .15s; }
        .tw-footer-play-btn:hover { border-color: #3ddc84; }
        .tw-footer-play-pre   { font-size: 12px; color: #3ddc84; opacity: .6; line-height: 1; }
        .tw-footer-play-name  { font-size: 12px; font-weight: 700; color: #3ddc84; line-height: 1.3; }
        .tw-footer-col-title  { font-size: 12px; font-weight: 700; color: var(--tw-footer-text-muted); text-transform: uppercase; letter-spacing: .14em; margin-bottom: 12px; }
        .tw-footer-col-links  { display: flex; flex-direction: column; gap: 8px; }
        .tw-footer-link       { font-size: 12px; color: var(--tw-footer-text-muted); text-decoration: none; display: flex; align-items: center; gap: 6px; cursor: pointer; transition: color .15s; }
        .tw-footer-link--terra{ color: var(--tw-terra); }
        .tw-footer-law-note   { font-size: 12px; color: var(--tw-footer-text-muted); line-height: 1.5; margin-top: 2px; }
        .tw-footer-wa-btn     { display: flex; align-items: center; gap: 8px; padding: 9px 11px; border-radius: 8px; background: rgba(37,211,102,.06); border: 1px solid rgba(37,211,102,.18); text-decoration: none; cursor: pointer; transition: border-color .12s; }
        .tw-footer-wa-btn:hover { border-color: rgba(37,211,102,.45); }
        .tw-footer-wa-num     { font-size: 12px; font-weight: 700; color: #25D366; }
        .tw-footer-wa-sub     { font-size: 12px; color: var(--tw-footer-text-muted); }
        .tw-footer-email-link { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--tw-footer-text-muted); text-decoration: none; cursor: pointer; padding: 2px 0; transition: color .15s; }
        .tw-footer-email-link:hover { color: var(--tw-footer-text); }
        .tw-footer-address    { display: flex; align-items: flex-start; gap: 7px; font-size: 12px; color: var(--tw-footer-text-muted); line-height: 1.5; }
        .tw-footer-social-label { font-size: 12px; color: var(--tw-footer-text-muted); margin-bottom: 7px; text-transform: uppercase; letter-spacing: .1em; }
        .tw-footer-social-row   { display: flex; gap: 6px; }
        .tw-footer-social-btn   { width: 28px; height: 28px; border-radius: 6px; background: var(--tw-footer-card); border: 1px solid var(--tw-footer-card-border); display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 13px; text-decoration: none; transition: border-color .15s; }
        .tw-footer-social-btn:hover { border-color: var(--tw-footer-text-muted); }

        /* Bottom bar */
        .tw-footer-bottom       { border-top: 1px solid var(--tw-footer-card-border); padding-top: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
        .tw-footer-bottom-left  { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 12px; color: var(--tw-footer-text-muted); }
        .tw-footer-bottom-right { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
        .tw-footer-bottom-sep   { color: var(--tw-footer-card-border); }
        .tw-footer-bottom-link  { font-size: 12px; color: var(--tw-footer-text-muted); text-decoration: none; transition: color .15s; }
        .tw-footer-bottom-link:hover { color: var(--tw-footer-text); }
        .tw-footer-badge        { display: flex; align-items: center; gap: 4px; padding: 4px 9px; border-radius: 5px; background: var(--tw-footer-card); border: 1px solid var(--tw-footer-card-border); font-size: 12px; color: var(--tw-footer-text-muted); font-weight: 600; }

        /* ── Responsive ──────────────────────────────────────────────── */
        @media (max-width: 1024px) {
          .tw-footer-grid4      { grid-template-columns: repeat(2,1fr); }
          .tw-footer-cols-grid  { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 640px) {
          .tw-footer-inner      { padding: 0 16px; }
          .tw-footer-grid4      { grid-template-columns: 1fr; }
          .tw-footer-cta-grid   { flex-direction: column; }
          .tw-footer-cols-grid  { grid-template-columns: 1fr; }
          .tw-footer-bottom     { flex-direction: column; align-items: flex-start; }
          .tw-footer-bottom-right { flex-wrap: wrap; }
        }
      `}</style>
    </footer>
  );
}
