// Estilos de Mis Pedidos (lista y detalle) del consumidor, según los mockups
// negocio-pedidos.html y caficultor-detalle.html (rol b2c). Prefijo twp- para no chocar.
export const PEDIDOS_B2C_CSS = `
.twp{font-family:'Montserrat',sans-serif;color:var(--tw-text)}
.twp-title{font-size:22px;font-weight:700;color:var(--tw-text);margin:0 0 4px}
.twp-sub{font-size:11px;color:var(--tw-text-muted);margin:0 0 16px}
.twp-filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.twp-chip{padding:5px 11px;border-radius:7px;background:transparent;border:1px solid var(--tw-border);font-size:11px;font-weight:600;color:var(--tw-text-muted);cursor:pointer;font-family:inherit}
.twp-chip:hover{border-color:var(--tw-terra);color:var(--tw-terra)}
.twp-chip.on{background:var(--tw-terra);color:#fff;border-color:var(--tw-terra)}
.twp-card{background:var(--tw-card);border:1px solid var(--tw-border);border-radius:12px;padding:13px 16px;margin-bottom:10px;cursor:pointer;transition:border-color .12s}
.twp-card:hover{border-color:var(--tw-terra)}
.twp-row{display:flex;align-items:center;gap:6px}
.twp-status{font-size:11px;font-weight:700;margin-left:auto;white-space:nowrap}
.twp-id{font-size:13px;font-weight:700;color:var(--tw-text)}
.twp-date{font-size:10px;color:var(--tw-text-muted);text-align:right}
.twp-prod{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.twp-thumb{width:34px;height:34px;background:var(--tw-bg);border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;border:1px solid var(--tw-border)}
.twp-prod-name{font-size:12px;font-weight:600;color:var(--tw-text)}
.twp-prod-sub{font-size:10px;color:var(--tw-text-muted)}
.twp-prod-price{font-size:12px;font-weight:700;color:var(--tw-text);margin-left:auto;white-space:nowrap}
.twp-footer{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid var(--tw-border);padding-top:10px;margin-top:4px}
.twp-total{white-space:nowrap;font-size:17px;font-weight:800;color:var(--tw-terra)}
.twp-mini{font-size:9px;color:var(--tw-text-muted)}
.twp-cafi{display:inline-flex;align-items:center;gap:4px;font-size:10px;font-weight:700;padding:2px 8px;border-radius:12px;background:rgba(143,175,138,.12);color:var(--tw-sage)}
.twp-letra{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(100,140,220,.18);color:#5c8dd6;font-size:9px;font-weight:800;flex-shrink:0}
.twp-grupo-banner{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:9px 9px 0 0;background:rgba(100,140,220,.07);border:1px solid rgba(100,140,220,.2);border-bottom:none;font-size:11px;color:var(--tw-text-muted);cursor:pointer;user-select:none;flex-wrap:wrap}
.twp-grupo-banner strong{color:var(--tw-text)}
.twp-grupo-wrap{border:1px solid rgba(100,140,220,.2);border-radius:0 0 12px 12px;overflow:hidden;margin-bottom:12px}
.twp-grupo-wrap .twp-card{border-radius:0;border:none;border-bottom:1px solid var(--tw-border);margin-bottom:0}
.twp-grupo-cta{padding:10px 14px;background:rgba(201,110,75,.05);border-top:1px solid rgba(201,110,75,.15);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.twp-btn{white-space:nowrap;padding:7px 14px;border-radius:8px;border:none;background:var(--tw-terra);color:#fff;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit}
.twp-btn:disabled{opacity:.55;cursor:default}
.twp-ghost{white-space:nowrap;padding:7px 14px;border-radius:8px;border:1px solid var(--tw-border);background:transparent;color:var(--tw-text-muted);font-size:11px;font-weight:600;cursor:pointer;font-family:inherit}
.twp-ghost:hover{border-color:var(--tw-terra);color:var(--tw-terra)}
.twp-ghost:disabled{opacity:.5;cursor:default;border-color:var(--tw-border);color:var(--tw-text-muted)}
.twp-empty{text-align:center;padding:40px 20px;color:var(--tw-text-muted);font-size:12px}

/* Detalle */
.twp-crumb{margin-bottom:14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.twp-crumb-back{font-size:13px;color:var(--tw-text-muted);cursor:pointer;background:none;border:none;padding:0;font-family:inherit}
.twp-crumb-back:hover{color:var(--tw-terra)}
.twp-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:12px;font-size:10px;font-weight:700}
.twp-grid{display:flex;gap:18px;align-items:flex-start}
.twp-main{flex:1;min-width:0}
.twp-side{width:300px;flex-shrink:0}
.twp-det{background:var(--tw-card);border:1px solid var(--tw-border);border-radius:14px;padding:18px;margin-bottom:14px}
.twp-sec{font-size:15px;font-weight:700;color:var(--tw-text);font-family:'Cormorant Garamond',serif;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--tw-border)}
.twp-kv{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:6px}
.twp-k{font-size:11px;color:var(--tw-text-muted);flex-shrink:0}
.twp-v{font-size:12px;font-weight:600;color:var(--tw-text);text-align:right;word-break:break-word}
.twp-mono{font-family:monospace}
.twp-statusbar{display:flex;align-items:flex-start;gap:14px;padding:14px 18px;background:var(--tw-card);border:1px solid var(--tw-border);border-radius:14px;margin-bottom:14px}
.twp-statusbar-ico{font-size:26px;flex-shrink:0}
.twp-statusbar-label{font-size:16px;font-weight:800;color:var(--tw-text);font-family:'Cormorant Garamond',serif}
.twp-statusbar-sub{font-size:10px;color:var(--tw-text-muted);margin-top:2px}
.twp-statusbar-amount{text-align:right;flex-shrink:0}
.twp-statusbar-monto{font-size:20px;font-weight:800;color:var(--tw-terra)}
.twp-statusbar{flex-wrap:wrap}
.twp-stepper{display:flex;align-items:flex-start;flex:1 1 100%;margin:4px 0 0}
.twp-step{display:flex;flex-direction:column;align-items:center;flex:1;position:relative}
.twp-step-dot{width:10px;height:10px;border-radius:50%;background:var(--tw-border);position:relative;z-index:1}
.twp-step-dot.done{background:var(--tw-sage)}
.twp-step-dot.cur{background:var(--tw-terra);box-shadow:0 0 0 3px rgba(201,110,75,.2)}
.twp-step-line{position:absolute;top:4px;left:50%;right:-50%;height:2px;background:var(--tw-border)}
.twp-step-line.done{background:var(--tw-sage)}
.twp-step:last-child .twp-step-line{display:none}
.twp-step-lbl{font-size:9px;color:var(--tw-text-muted);margin-top:5px;text-align:center;white-space:nowrap}
.twp-step-lbl.done{color:var(--tw-sage)}
.twp-step-lbl.cur{color:var(--tw-terra);font-weight:700}
.twp-prow{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid var(--tw-border)}
.twp-prow:last-of-type{border-bottom:none}
.twp-pico{width:38px;height:38px;border-radius:9px;background:rgba(201,110,75,.1);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}
.twp-pprice{margin-left:auto;font-size:13px;font-weight:800;color:var(--tw-terra);flex-shrink:0}
.twp-note{margin-top:12px;padding:10px 12px;border-radius:9px;font-size:11px;line-height:1.5}
.twp-note.info{background:rgba(112,144,192,.06);border:1px solid rgba(112,144,192,.2);color:var(--tw-text-muted)}
.twp-note.ok{background:rgba(143,175,138,.08);border:1px solid rgba(143,175,138,.2);color:var(--tw-sage)}
.twp-note.warn{background:rgba(201,110,75,.06);border:1px solid rgba(201,110,75,.15);color:var(--tw-terra)}
.twp-p{font-size:12px;color:var(--tw-text-muted);line-height:1.6;margin:0}
.twp-full{width:100%;box-sizing:border-box;white-space:normal;line-height:1.4;padding:10px 18px;border-radius:10px;font-size:12px}
.twp-full + .twp-full{margin-top:8px}
.twp-label{font-size:9px;font-weight:700;color:var(--tw-text-muted);text-transform:uppercase;letter-spacing:.07em;display:block;margin-bottom:4px}
.twp-inp{width:100%;padding:9px 12px;border-radius:9px;border:1px solid var(--tw-border);background:var(--tw-bg);color:var(--tw-text);font-size:12px;font-family:inherit;box-sizing:border-box;outline:none;margin-bottom:10px}
.twp-inp:focus{border-color:var(--tw-terra)}
.twp-fotos{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.twp-foto{width:56px;height:56px;border-radius:8px;object-fit:cover;border:1px solid var(--tw-border)}

@media (max-width: 860px){
  .twp-grid{flex-direction:column;align-items:stretch}
  .twp-side{width:100%}
  .twp-stepper .twp-step-lbl{font-size:10px;white-space:normal;line-height:1.25;padding:0 3px}
  .twp-full{min-height:44px}
}
`
