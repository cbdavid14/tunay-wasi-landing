// Estilos de las negociaciones B2B (prefijo nx-), según el mockup negocio-ofertas.html.
export const OFERTAS_CSS = `
.nx{width:100%;max-width:1180px;margin:0 auto}
.nx,.nx-velo{font-family:'Montserrat',sans-serif;color:var(--tw-text);font-size:13px;line-height:1.5}
.nx *,.nx-velo *{box-sizing:border-box}
.nx h2,.nx h3,.nx-velo h3,.nx-velo h4,.nx p,.nx-velo p{margin:0}
.nx button,.nx input,.nx textarea,.nx select,.nx-velo button,.nx-velo input,.nx-velo textarea,.nx-velo select{font-family:inherit}
.nx :focus-visible,.nx-velo :focus-visible{outline:2px solid var(--tw-terra);outline-offset:2px}
.nx-btn{min-height:38px;padding:0 18px;border-radius:9px;border:1px solid var(--tw-border-dark);background:transparent;color:var(--tw-text);font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}
.nx-btn:hover:not(:disabled){border-color:var(--tw-terra);color:var(--tw-terra)}
.nx-btn.pri{background:var(--tw-terra);border-color:var(--tw-terra);color:#fff}
.nx-btn.pri:hover:not(:disabled){background:var(--tw-terra-h);color:#fff}
.nx-btn.no{color:var(--tw-error)}
.nx-btn:disabled{opacity:.45;cursor:not-allowed}
.nx-btn.full{width:100%;margin-top:14px;min-height:44px}
.nx-fila{display:flex;align-items:center;justify-content:space-between;gap:10px}
.nx-s{font-size:11.5px;color:var(--tw-text-muted)}
.nx-rojo{color:var(--tw-error);font-weight:700}
.nx-acc{display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
.nx-nota{font-size:11.5px;color:var(--tw-text-muted);margin-top:2px;overflow-wrap:anywhere}
.nx-dato{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:7px 0;border-bottom:1px solid var(--tw-border);font-size:12px}
.nx-dato>span{color:var(--tw-text-muted);flex-shrink:0}
.nx-dato>b{text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.nx-dato s{display:block;font-weight:500;color:var(--tw-text-muted)}
.nx-dato em{margin-left:4px;font-style:normal;font-size:10.5px;font-weight:700;color:var(--tw-terra)}
.nx-dato.cambio{background:rgba(201,110,75,.09);margin:0 -8px;padding-left:8px;padding-right:8px}
.nx-dato.tot{border:0;padding-top:12px;font-size:13px}
.nx-dato.tot>span{color:var(--tw-text);font-weight:700}
.nx-dato.tot>b{font-size:20px;color:var(--tw-terra);white-space:nowrap}
.nx-head{display:flex;align-items:center;gap:16px;margin-bottom:16px}
.nx-head>div{flex:1;min-width:0}
.nx-head h2{font-family:'Cormorant Garamond',serif;font-size:28px;font-weight:700;line-height:1.15}
.nx-head p{color:var(--tw-text-muted);font-size:12px}
.nx-back{background:none;border:0;color:var(--tw-terra);font-size:12px;font-weight:700;cursor:pointer;padding:4px 0;margin-bottom:8px}
.nx-tabs{display:flex;gap:4px;border-bottom:1px solid var(--tw-border);margin-bottom:16px;overflow-x:auto}
.nx-tab{background:none;border:0;border-bottom:2px solid transparent;padding:9px 14px;font-size:12px;font-weight:600;color:var(--tw-text-muted);cursor:pointer;white-space:nowrap}
.nx-tab.on{color:var(--tw-terra);border-color:var(--tw-terra)}
.nx-tab b{margin-left:4px}
.nx-split{display:grid;grid-template-columns:minmax(290px,350px) minmax(0,1fr);gap:20px;align-items:start}
.nx-sec{font-size:11px;font-weight:700;color:var(--tw-text-muted);margin:0 0 6px}
.nx-item+.nx-sec{margin-top:16px}
.nx-item{display:block;width:100%;text-align:left;background:var(--tw-card);border:1px solid var(--tw-border);border-radius:11px;padding:12px 14px;margin-bottom:8px;cursor:pointer;color:var(--tw-text);line-height:1.5}
.nx-item:hover{border-color:var(--tw-terra)}
.nx-item.on{border-color:var(--tw-terra);box-shadow:inset 0 0 0 1px var(--tw-terra)}
.nx-item.urg{border-color:var(--tw-error)}
.nx-item.urg.on{box-shadow:inset 0 0 0 1px var(--tw-error)}
.nx-t{font-size:13px;font-weight:700}
.nx-num{font-variant-numeric:tabular-nums}
.nx-pill{flex-shrink:0;padding:2px 9px;border-radius:20px;font-size:10.5px;font-weight:700;border:1px solid currentColor}
.nx-pill.toca{color:var(--tw-info)}.nx-pill.espera{color:var(--tw-text-muted)}.nx-pill.ok{color:var(--tw-sage-d)}.nx-pill.mal{color:var(--tw-error)}
.nx-card{background:var(--tw-card);border:1px solid var(--tw-border);border-radius:12px;padding:18px 20px;margin-bottom:14px}
.nx-card h3{font-size:13px;font-weight:700;margin-bottom:10px}
.nx-lote{font-family:'Cormorant Garamond',serif;font-size:23px;font-weight:700;line-height:1.2}
.nx-cmp{display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:16px;margin:16px 0 14px;padding:14px 0;border-top:1px solid var(--tw-border);border-bottom:1px solid var(--tw-border)}
.nx-cmp span{display:block;font-size:11px;color:var(--tw-text-muted)}
.nx-cmp b{font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.nx-cmp .previo b{font-weight:500;text-decoration:line-through;color:var(--tw-text-muted)}
.nx-cmp .fuerte b{font-size:20px;color:var(--tw-terra)}
.nx-rondas{display:flex;gap:6px;margin:6px 0 2px}
.nx-rondas i{flex:1;height:5px;border-radius:3px;background:var(--tw-border)}
.nx-rondas i.on{background:var(--tw-terra)}
.nx-tabla{width:100%;border-collapse:collapse;font-size:12px}
.nx-tabla th{text-align:left;font-size:11px;font-weight:600;color:var(--tw-text-muted);padding:0 8px 6px 0;border-bottom:1px solid var(--tw-border)}
.nx-tabla td{padding:9px 8px 9px 0;border-bottom:1px solid var(--tw-border);vertical-align:top}
.nx-tabla tr:last-child td{border-bottom:0;padding-bottom:0}
.nx-tabla .d{text-align:right;padding-right:0;padding-left:8px;font-variant-numeric:tabular-nums;white-space:nowrap}
.nx-vacio{padding:44px 20px;text-align:center;color:var(--tw-text-muted);border:1px dashed var(--tw-border-dark);border-radius:12px}
.nx-vacio .nx-btn{margin-top:12px}
.nx-lotes{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}
.nx-lotes .nx-card{margin:0;display:flex;flex-direction:column}
.nx-lotes .pie{margin:10px 0 14px}
.nx-dos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:auto}
.nx-dos .nx-btn{padding:0 8px}
.nx-2{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start}
.nx-pega{position:sticky;top:68px}
.nx-copia{border:0;background:none;color:var(--tw-terra);font-size:11px;font-weight:700;cursor:pointer;margin-left:10px;padding:2px 0}
.nx-vols{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}
.nx-op{width:100%;text-align:left;padding:12px 14px;border:1px solid var(--tw-border-dark);border-radius:10px;background:transparent;color:var(--tw-text);font-size:12.5px;font-weight:600;line-height:1.45;cursor:pointer}
.nx-op:hover:not(:disabled){border-color:var(--tw-terra)}
.nx-op.on{border-color:var(--tw-terra);background:rgba(201,110,75,.09);box-shadow:inset 0 0 0 1px var(--tw-terra)}
.nx-op:disabled{opacity:.45;cursor:not-allowed}
.nx-op small{display:block;font-size:11px;font-weight:500;color:var(--tw-text-muted)}
.nx-env{border:1px solid var(--tw-border-dark);border-radius:10px;overflow:hidden;margin-bottom:8px}
.nx-env.on{border-color:var(--tw-terra);background:rgba(201,110,75,.04)}
.nx-env-h{display:flex;align-items:center;gap:10px;width:100%;padding:12px 14px;border:0;background:none;color:var(--tw-text);font-size:12.5px;font-weight:700;text-align:left;cursor:pointer}
.nx-env-h:disabled{opacity:.45;cursor:not-allowed}
.nx-env-h .ico{font-size:16px}
.nx-env-h .txt{flex:1;min-width:0;overflow-wrap:anywhere}
.nx-env-h small{display:block;font-size:11px;font-weight:500;color:var(--tw-text-muted)}
.nx-env-h em{font-style:normal;font-size:11.5px;white-space:nowrap;color:var(--tw-terra)}
.nx-env-h i{width:16px;height:16px;border-radius:50%;border:2px solid var(--tw-border-dark);flex-shrink:0}
.nx-env-h[aria-pressed=true]>i{border-color:var(--tw-terra);background:radial-gradient(var(--tw-terra) 0 45%,transparent 50%)}
.nx-sub{border-top:1px solid var(--tw-border);padding:11px 14px;display:grid;gap:6px}
.nx-sub .nx-env-h{padding:8px 10px;border:1px solid var(--tw-border-dark);border-radius:8px;font-size:12px;font-weight:600}
.nx-sub .nx-env-h[aria-pressed=true]{border-color:var(--tw-terra)}
.nx-campo{display:block;font-size:12px;font-weight:600;margin-bottom:12px}
.nx-campo:last-child{margin-bottom:0}
.nx-in{display:flex;align-items:center;gap:8px;margin-top:5px;font-weight:500;color:var(--tw-text-muted)}
.nx-in input,.nx-area,.nx-sel{background:var(--tw-bg);border:1px solid var(--tw-border-dark);border-radius:9px;color:var(--tw-text);padding:9px 12px;font-size:14px}
.nx-in input{width:130px;min-width:0;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
.nx-area{display:block;width:100%;height:76px;margin-top:5px;resize:vertical;font-size:12.5px}
.nx-sel{display:block;width:100%;margin-top:5px;font-size:12.5px;font-weight:600}
.nx-pasos{display:flex;gap:8px;margin:0 0 18px;padding:0;list-style:none}
.nx-pasos li{flex:1;border-top:3px solid var(--tw-border);padding-top:7px;font-size:12px;font-weight:600;color:var(--tw-text-muted)}
.nx-pasos .ok{border-color:var(--tw-sage);color:var(--tw-text)}
.nx-pasos .on{border-color:var(--tw-terra);color:var(--tw-terra)}
.nx-aviso{border:1px solid var(--tw-border);border-radius:12px;padding:14px 18px;margin-bottom:14px;background:var(--tw-card)}
.nx-aviso.mal{border-color:var(--tw-error)}.nx-aviso.ok{border-color:var(--tw-sage)}
.nx-subir{width:100%;padding:24px 14px;border:1.5px dashed var(--tw-border-dark);border-radius:11px;background:transparent;color:var(--tw-text);font-size:12.5px;font-weight:600;cursor:pointer;overflow-wrap:anywhere}
.nx-subir.ok{border-style:solid;border-color:var(--tw-sage)}
.nx-sellos,.nx-taza{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.nx-sellos span{padding:2px 9px;border-radius:6px;border:1px solid var(--tw-border-dark);font-size:11px;font-weight:600;color:var(--tw-text-muted)}
.nx-taza span{padding:4px 11px;border-radius:20px;background:var(--tw-sage-muted);font-size:12px;font-weight:600}
.nx-link{background:none;border:0;padding:4px 0;color:var(--tw-terra);font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.nx-velo{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:1200;display:flex;align-items:center;justify-content:center;padding:20px}
.nx-velo.lado{z-index:1210;padding:0;justify-content:flex-end;align-items:stretch}
.nx-dialogo{width:100%;max-width:470px;max-height:90vh;overflow:auto;background:var(--tw-card);border:1px solid var(--tw-border);border-radius:16px;padding:22px 24px}
.nx-dialogo h3{font-family:'Cormorant Garamond',serif;font-size:23px;line-height:1.2;margin-bottom:6px}
.nx-2c{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
.nx-ficha{width:100%;max-width:460px;display:flex;flex-direction:column;background:var(--tw-card);animation:nx-entra .2s ease-out}
@keyframes nx-entra{from{transform:translateX(40px);opacity:0}}
@media(prefers-reduced-motion:reduce){.nx-ficha{animation:none}}
.nx-ficha-c{flex:1;overflow-y:auto;padding:0 24px 24px}
.nx-ficha h4{font-size:13px;font-weight:700;margin:20px 0 4px}
.nx-ficha p{margin-top:8px}
.nx-foto{position:relative;height:150px;margin:0 -24px 16px;background:linear-gradient(135deg,#1f3028,#6d8e68);display:flex;align-items:center;justify-content:center;font-size:56px}
.nx-foto img{width:100%;height:100%;object-fit:cover}
.nx-x{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;border:0;background:var(--tw-card);color:var(--tw-text);font-size:14px;cursor:pointer}
.nx-ficha-p{display:flex;justify-content:space-between;gap:12px;margin-top:14px;padding:12px 0;border-top:1px solid var(--tw-border);border-bottom:1px solid var(--tw-border)}
.nx-ficha-p span{display:block;font-size:11px;color:var(--tw-text-muted)}
.nx-ficha-p b{font-size:14px;font-variant-numeric:tabular-nums}
.nx-ficha-p .fuerte b{color:var(--tw-terra)}
.nx-falta{padding:11px 13px;border:1px solid var(--tw-border);border-radius:9px;font-size:12px;color:var(--tw-text-muted)}
.nx-ficha-pie{display:flex;gap:10px;padding:14px 24px;border-top:1px solid var(--tw-border)}
.nx-ficha-pie .nx-btn{flex:1;padding:0 8px;min-height:42px}
.nx-solo-movil{display:none}
@media(max-width:1100px){.nx-split{grid-template-columns:270px minmax(0,1fr);gap:14px}.nx-2{grid-template-columns:minmax(0,1fr) 290px;gap:14px}.nx-cmp{grid-template-columns:1fr 1fr;gap:12px}}
@media(max-width:820px){
  .nx-2,.nx-split{grid-template-columns:minmax(0,1fr)}
  .nx-pega{position:static}
  .nx-split.lista>.nx-det,.nx-split.detalle>.nx-lista{display:none}
  .nx-solo-movil{display:block}
  .nx-head{flex-wrap:wrap}
  .nx-card{padding:16px}
  .nx-tabla th:last-child,.nx-tabla td:last-child{display:none}
  .nx-det .nx-acc .nx-btn{flex:1}
  .nx-aviso.nx-fila{flex-wrap:wrap}
}
`
