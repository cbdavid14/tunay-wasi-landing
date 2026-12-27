// Estilos de las muestras (prefijo mu-), según el mockup _muestras.css. Van después de OFERTAS_CSS (nx-).
export const MUESTRAS_CSS = `
.mu{max-width:860px;margin:0 auto}
.mu .nx-head{flex-wrap:wrap}
.mu-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.mu-tab{min-height:34px;padding:0 14px;border-radius:17px;border:1px solid var(--tw-border);background:transparent;color:var(--tw-text-muted);font-size:11.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.mu-tab:hover{border-color:var(--tw-terra);color:var(--tw-terra)}
.mu-tab.on{border-color:var(--tw-terra);color:var(--tw-terra);background:rgba(201,110,75,.1)}
.mu-item{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:13px 14px;margin-bottom:8px;background:var(--tw-card);border:1px solid var(--tw-border);border-radius:12px;color:var(--tw-text);font-size:12px;line-height:1.5;cursor:pointer}
.mu-item:hover{border-color:var(--tw-terra)}
.mu-ico{font-size:20px}
.mu-inf{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;overflow-wrap:anywhere}
.mu-inf>b{font-size:13px}
.mu-inf>span{font-size:11px;color:var(--tw-text-muted)}
.mu-pill{flex-shrink:0;font-size:11px;font-weight:700;padding:3px 10px;border-radius:12px;border:1px solid currentColor;color:var(--tw-text-muted)}
.mu-pill.espera{color:var(--tw-info)}.mu-pill.pagar,.mu-pill.toca{color:var(--tw-terra)}.mu-pill.ok{color:var(--tw-sage-d)}.mu-pill.mal{color:var(--tw-error)}
.mu-2c{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:16px;align-items:start}
.nx-card.mu-acc{border-color:var(--tw-terra)}
.nx-card.mu-acc h3{margin-bottom:4px}
.mu-acc .mu-item{background:var(--tw-bg)}
.mu-acc .mu-item:last-child{margin-bottom:0}
.mu-cod{width:100%}.mu-cod input{flex:1;width:100%;font-size:14px}
.mu-linea{list-style:none;margin:0;padding:0}
.mu-linea li{position:relative;display:flex;justify-content:space-between;gap:8px;padding:0 0 18px 22px;font-size:12px;color:var(--tw-text-muted)}
.mu-linea li:last-child{padding-bottom:0}
.mu-linea li b{font-weight:600}.mu-linea li span{font-size:11px;white-space:nowrap}
.mu-linea li:before{content:'';position:absolute;left:0;top:3px;width:10px;height:10px;border-radius:50%;border:2px solid var(--tw-border-dark);background:var(--tw-card);z-index:1}
.mu-linea li:not(:last-child):after{content:'';position:absolute;left:4px;top:8px;bottom:-5px;width:2px;background:var(--tw-border)}
.mu-linea .ok,.mu-linea .on,.mu-linea .fin{color:var(--tw-text)}
.mu-linea .ok:before{border-color:var(--tw-sage);background:var(--tw-sage)}
.mu-linea .ok:not(:last-child):after{background:var(--tw-sage)}
.mu-linea .on:before{border-color:var(--tw-terra);background:var(--tw-terra)}.mu-linea .on b{color:var(--tw-terra);font-weight:700}
.mu-linea .fin:before{border-color:var(--tw-text-muted);background:var(--tw-text-muted)}
.mu-cata{--c:var(--tw-sage);font-size:12px;display:flex;flex-wrap:wrap;align-items:center;gap:22px 30px}
.mu-cata.baja{--c:#c9a060}
.mu-cata-datos{flex:1 1 240px;min-width:0}
.mu-cata-inf{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.mu-cata-inf>b{font-size:14px}
.mu-puntaje{font-size:26px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.mu-puntaje small{margin-left:6px;font-size:11px;font-weight:600;color:var(--tw-text-muted)}
.mu-dif{padding:3px 10px;border-radius:12px;border:1px solid var(--tw-border);font-size:11px;font-weight:600}
.mu-dif.mas{border-color:var(--tw-sage)}.mu-dif.menos{border-color:#c9a060}
.mu-escala{max-width:460px;margin:20px 8px 0}
.mu-barra{position:relative;height:8px;border-radius:4px;background:linear-gradient(90deg,var(--tw-border) 50%,var(--tw-sage) 50%)}
.mu-barra i{position:absolute;top:50%;border-radius:50%;transform:translate(-50%,-50%)}
.mu-barra .cata{width:18px;height:18px;background:var(--tw-terra);border:3px solid var(--tw-card)}
.mu-barra .ficha{width:16px;height:16px;background:var(--tw-card);border:3px solid var(--tw-text-muted)}
.mu-ejes{position:relative;height:16px;margin-top:9px;font-size:10.5px;color:var(--tw-text-muted)}
.mu-ejes span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.mu-ley{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:8px;font-size:11.5px}
.mu-ley span:before{content:'';display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:50%;vertical-align:-1px}
.mu-ley .cata:before{background:var(--tw-terra)}.mu-ley .ficha:before{border:2.5px solid var(--tw-text-muted)}
.mu-cita{margin:14px 0 0;padding:10px 14px;border-left:3px solid var(--c);border-radius:0 8px 8px 0;background:var(--tw-bg);font-size:12.5px;overflow-wrap:anywhere;white-space:pre-line}
.mu-rueda{flex:0 1 330px;width:100%;max-width:330px;margin:0 auto}
.mu-rueda svg{display:block;width:100%;height:auto}
.mu-rueda path{stroke:var(--tw-card);stroke-width:1.5;opacity:.16}
.mu-rueda .fam path{opacity:.35}
.mu-rueda .on path{opacity:1}
.mu-rueda text{font-family:'Montserrat',sans-serif;font-size:10px;font-weight:600;text-anchor:middle;dominant-baseline:central;fill:var(--tw-text-muted);pointer-events:none}
.mu-rueda .fam text{fill:var(--tw-text)}
.mu-rueda .on text{fill:#1d1512;font-weight:700}
.mu-rueda .c1{font-size:24px;font-weight:700;fill:var(--tw-text)}
.mu-rueda .c2{font-size:9.5px}
.mu-rueda.edita .sab{cursor:pointer}
.mu-rueda.edita .sab:hover:not(.on) path{opacity:.45}
.mu-rueda.edita .sab:focus{outline:none}
.mu-rueda.edita .sab:focus-visible path{stroke:var(--tw-terra);stroke-width:3}
.mu-sabs{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px;font-size:12px}
.mu-sabs i{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:3px}
@media(max-width:820px){
  .mu-2c{grid-template-columns:minmax(0,1fr)}
  .mu-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:2px}
  .mu-item{flex-wrap:wrap;gap:8px 12px}
  .mu-item .mu-inf{flex:1 1 calc(100% - 50px)}
  .mu-item .mu-pill{margin-left:35px}
  .mu .nx-acc .nx-btn{flex:1}
}
`
