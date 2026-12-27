/**
 * CatalogoPublicoV2 — diseño editorial (Cormorant Garamond + Montserrat)
 * Inspirado en el mockup tunaywasi-marketplace-editorial.html
 */
import React, { useState, useEffect, useMemo } from 'react'
import { fetchProductos, fetchCaficultores, fetchProducto } from '../service'
import { calcularPrecioFinal } from '../config'
import type { ProductoONE, CaficultorONE, FormatoONE } from '../types'
import type { CatalogoProps } from './catalogo/catalogoData'
import { DetalleProductoInline } from './catalogo/DetalleProductoInline'
import { navigate } from '@/router'
import { configMuestra } from '../muestras'
import { esNegociable } from '../pages/negocio/_shared/resumenNegocio'
import { RUTA_OFERTAS_NEGOCIO } from '../pages/negocio/_shared/rutas'

// ─── Colores editoriales (compatibles con modo claro y oscuro) ────────────────

/*
 * CSS global inyectado cuando el modo editorial está activo (clase ed-mode en <html>).
 * - Cream/white: sobreescribe --tw-* globalmente (header + body + footer adoptan paleta editorial)
 * - Dark: solo el .ed-wrap adopta colores verdes; header/menú/footer conservan su negro original
 */
const CSS_GLOBAL = `
  /* CREAM — solo el contenido editorial adopta tono cálido; header/footer conservan sus colores */
  html.ed-mode:not([data-theme="dark"]):not([data-theme="white"]) .ed-wrap {
    --tw-bg:           #f4ece1;
    --tw-bg-alt:       #ede1d1;
    --tw-card:         #fbf7f1;
    --tw-card-hover:   #fff9f4;
    --tw-text:         #1d2621;
    --tw-text-muted:   #5d6760;
    --tw-text-faint:   #a0ada8;
    --tw-terra:        #c86d48;
    --tw-terra-h:      #a85433;
    --tw-sage:         #7ea17c;
    --tw-border:       #dfd2c1;
    --tw-border-dark:  #c8b9a8;
    --tw-shadow-sm:    0 4px 12px -4px rgba(29,50,40,0.1);
    --tw-shadow-md:    0 10px 28px -10px rgba(29,50,40,0.14);
  }
  /* WHITE — solo el ed-wrap en blanco; header/footer intactos */
  html.ed-mode[data-theme="white"] .ed-wrap {
    --tw-bg:           #ffffff;
    --tw-bg-alt:       #f8f8f8;
    --tw-card:         #ffffff;
    --tw-card-hover:   #fafafa;
    --tw-text:         #1d2621;
    --tw-text-muted:   #5d6760;
    --tw-text-faint:   #9aada4;
    --tw-terra:        #c86d48;
    --tw-terra-h:      #a85433;
    --tw-sage:         #7ea17c;
    --tw-border:       #e8e8e8;
    --tw-border-dark:  #d0d0d0;
    --tw-shadow-sm:    0 2px 8px -2px rgba(0,0,0,0.08);
    --tw-shadow-md:    0 8px 24px -8px rgba(0,0,0,0.12);
    --ed-cream:        #ffffff;
    --ed-cream-2:      #f8f8f8;
    --ed-card-bg:      #ffffff;
    --ed-border:       #e8e8e8;
    --ed-ink:          #1d2621;
    --ed-ink-muted:    #5d6760;
  }
  /* DARK — header/menú/footer conservan negro del sistema;
     solo .ed-wrap adopta los verdes editoriales */
  html.ed-mode[data-theme="dark"] .ed-wrap {
    --ed-cream:        #14221b;
    --ed-cream-2:      #192b22;
    --ed-forest:       #1d3228;
    --ed-forest-deep:  #0b140f;
    --ed-forest-soft:  #274235;
    --ed-terra:        #d47a55;
    --ed-terra-dark:   #e08863;
    --ed-sage:         #8fb38d;
    --ed-ink:          #f3ece2;
    --ed-ink-muted:    #b3c0b7;
    --ed-card-bg:      #1a2d24;
    --ed-border:       rgba(245,237,226,0.14);
    --ed-shadow-soft:  0 12px 30px rgba(0,0,0,0.28);
    --ed-shadow-card:  0 8px 22px rgba(0,0,0,0.22);
  }
`

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600;1,700&family=Montserrat:wght@400;500;600;700;800&display=swap');

  .ed-wrap {
    --ed-cream: #f4ece1;
    --ed-cream-2: #ede1d1;
    --ed-forest: #1d3228;
    --ed-forest-deep: #14241c;
    --ed-forest-soft: #274235;
    --ed-terra: #c86d48;
    --ed-terra-dark: #a85433;
    --ed-sage: #7ea17c;
    --ed-ink: #1d2621;
    --ed-ink-muted: #5d6760;
    --ed-card-bg: #fbf7f1;
    --ed-border: #dfd2c1;
    --ed-shadow-soft: 0 10px 28px rgba(29,50,40,0.08);
    --ed-shadow-card: 0 6px 18px rgba(29,50,40,0.06);
    font-family: 'Montserrat', sans-serif;
    background: var(--ed-cream);
    color: var(--ed-ink);
  }

  [data-theme="dark"] .ed-wrap {
    --ed-cream: #14221b;
    --ed-cream-2: #192b22;
    --ed-forest: #111d17;
    --ed-forest-deep: #0b140f;
    --ed-forest-soft: #1d3228;
    --ed-terra: #d47a55;
    --ed-terra-dark: #e08863;
    --ed-sage: #8fb38d;
    --ed-ink: #f3ece2;
    --ed-ink-muted: #b3c0b7;
    --ed-card-bg: #1a2d24;
    --ed-border: rgba(245,237,226,0.14);
    --ed-shadow-soft: 0 12px 30px rgba(0,0,0,0.28);
    --ed-shadow-card: 0 8px 22px rgba(0,0,0,0.22);
  }

  .ed-eyebrow {
    font-size: 10px; font-weight: 700; letter-spacing: 0.16em;
    text-transform: uppercase; color: var(--ed-terra);
  }

  /* Hero band */
  .ed-hero-band {
    max-width: 1220px; margin: 0 auto;
    padding: 28px 20px 10px;
  }
  .ed-hero-grid {
    display: grid; grid-template-columns: 1.35fr 0.95fr;
    gap: 20px; align-items: stretch;
  }
  .ed-hero-main {
    background: var(--ed-card-bg); border: 1px solid var(--ed-border);
    border-radius: 20px; padding: 26px 28px;
    box-shadow: var(--ed-shadow-soft);
    display: flex; flex-direction: column;
    justify-content: space-between; gap: 18px;
  }
  .ed-hero-title {
    font-family: 'Cormorant Garamond', serif;
    font-size: clamp(32px,4vw,50px); font-weight: 600;
    line-height: 1.04; margin: 6px 0 10px; color: var(--ed-ink);
  }
  .ed-hero-title em { font-style: italic; color: var(--ed-terra); }
  .ed-hero-sub { margin: 0; font-size: 12.5px; color: var(--ed-ink-muted); max-width: 60ch; }
  .ed-hero-cta-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

  .ed-hero-model {
    background: var(--ed-forest); color: #f5ede2;
    border-radius: 20px; padding: 24px;
    display: flex; flex-direction: column;
    justify-content: space-between; gap: 14px;
    box-shadow: var(--ed-shadow-soft);
  }
  .ed-model-title {
    font-family: 'Cormorant Garamond', serif;
    font-size: 26px; font-weight: 600; line-height: 1.1; margin: 4px 0 6px;
  }
  .ed-model-point {
    background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
    border-radius: 12px; padding: 10px 12px;
  }
  .ed-model-point strong { display: block; font-size: 11px; color: #fff; margin-bottom: 2px; }
  .ed-model-point span  { display: block; font-size: 10.5px; color: #b8c4bc; line-height: 1.4; }

  /* Value strip */
  .ed-value-strip {
    max-width: 1220px; margin: 0 auto;
    padding: 6px 20px 20px;
    display: grid; grid-template-columns: repeat(3,1fr); gap: 12px;
  }
  .ed-value-pill {
    background: var(--ed-card-bg); border: 1px solid var(--ed-border);
    border-radius: 14px; padding: 12px 15px;
    display: flex; align-items: flex-start; gap: 10px;
  }
  .ed-value-pill strong { display: block; font-size: 11.5px; color: var(--ed-ink); }
  .ed-value-pill span   { display: block; font-size: 10.5px; color: var(--ed-ink-muted); }

  /* Marketplace section */
  .ed-market {
    max-width: 1220px; margin: 0 auto;
    padding: 10px 20px 44px;
  }
  .ed-market-head {
    display: flex; align-items: flex-end; justify-content: space-between;
    gap: 14px; flex-wrap: wrap; margin-bottom: 14px;
  }
  .ed-market-head h2 {
    font-family: 'Cormorant Garamond', serif;
    font-size: 34px; font-weight: 600; margin: 2px 0 0; line-height: 1.05;
  }
  .ed-market-meta { font-size: 11.5px; font-weight: 600; color: var(--ed-ink-muted); }

  /* Filter toolbar */
  .ed-filter-toolbar {
    background: var(--ed-card-bg); border: 1px solid var(--ed-border);
    border-radius: 16px; padding: 14px 16px; margin-bottom: 22px;
    box-shadow: var(--ed-shadow-card);
    display: flex; flex-direction: column; gap: 12px;
  }
  .ed-filter-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .ed-search {
    flex: 1; min-width: 220px;
    background: var(--ed-cream); border: 1px solid var(--ed-border);
    border-radius: 10px; padding: 9px 12px;
    font-family: 'Montserrat', sans-serif; font-size: 11.5px;
    color: var(--ed-ink); outline: none;
  }
  .ed-search:focus { border-color: var(--ed-terra); }
  .ed-search::placeholder { color: var(--ed-ink-muted); }
  .ed-filter-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ed-filter-label {
    font-size: 9.5px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.08em; color: var(--ed-ink-muted); margin-right: 4px;
  }
  .ed-chip {
    padding: 5px 11px; border-radius: 999px;
    border: 1px solid var(--ed-border); background: var(--ed-cream);
    color: var(--ed-ink);
    font-family: 'Montserrat', sans-serif; font-size: 10.5px; font-weight: 600;
    cursor: pointer; transition: all 0.14s ease;
  }
  .ed-chip:hover { border-color: var(--ed-terra); color: var(--ed-terra); }
  .ed-chip.active { background: var(--ed-forest); color: #f5ede2; border-color: var(--ed-forest); }
  [data-theme="dark"] .ed-chip.active { background: var(--ed-terra); color: #fff; border-color: var(--ed-terra); }

  /* Category block */
  .ed-cat-block { margin-bottom: 32px; }
  .ed-cat-header {
    display: flex; align-items: baseline; justify-content: space-between;
    gap: 10px; margin-bottom: 14px;
    border-bottom: 1px solid var(--ed-border); padding-bottom: 7px;
  }
  .ed-cat-title {
    font-family: 'Cormorant Garamond', serif;
    font-size: 26px; font-weight: 700; margin: 0; color: var(--ed-ink);
  }
  .ed-cat-sub { font-size: 11px; color: var(--ed-ink-muted); }
  .ed-lots-grid {
    display: grid; grid-template-columns: repeat(3,1fr); gap: 16px;
  }

  /* Lot card */
  .ed-lot-card {
    background: var(--ed-card-bg); border: 1px solid var(--ed-border);
    border-radius: 16px; overflow: hidden;
    box-shadow: var(--ed-shadow-card);
    display: flex; flex-direction: column;
    transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  }
  .ed-lot-card:hover { transform: translateY(-2px); border-color: var(--ed-terra); box-shadow: 0 8px 22px rgba(200,109,72,0.18); }
  .ed-lot-card.ed-green-lot:hover { border-color: var(--ed-sage); box-shadow: 0 8px 22px rgba(126,161,124,0.2); }

  .ed-lot-media {
    position: relative; height: 172px;
    background: #231b17; overflow: hidden; cursor: pointer;
  }
  .ed-lot-media.ed-green-media { background: #162419; }
  .ed-lot-media img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.35s ease; }
  .ed-lot-media:hover img { transform: scale(1.04); }
  .ed-lot-scrim {
    position: absolute; inset: 0;
    background: linear-gradient(180deg,rgba(16,12,10,0.18) 0%,rgba(16,12,10,0.04) 45%,rgba(16,12,10,0.78) 100%);
    pointer-events: none;
  }
  .ed-lot-media.ed-green-media .ed-lot-scrim {
    background: linear-gradient(180deg,rgba(10,22,14,0.20) 0%,rgba(10,22,14,0.04) 45%,rgba(10,22,14,0.82) 100%);
  }
  .ed-lot-pack-tag {
    position: absolute; top: 8px; left: 8px; z-index: 3;
    padding: 3px 8px; border-radius: 5px;
    background: rgba(24,18,14,0.78); border: 1px solid rgba(255,255,255,0.18);
    color: #fff5eb; font-size: 8px; font-weight: 700; letter-spacing: 0.03em;
    backdrop-filter: blur(4px); pointer-events: none;
  }
  .ed-lot-media.ed-green-media .ed-lot-pack-tag {
    background: rgba(15,32,20,0.82); border-color: rgba(143,175,138,0.4); color: #dcf2dc;
  }
  .ed-lot-badges {
    position: absolute; top: 8px; right: 10px;
    display: flex; align-items: center;
    gap: 5px; z-index: 2;
  }
  .ed-pill-badge {
    font-size: 9px; font-weight: 700; padding: 3px 8px;
    border-radius: 999px; backdrop-filter: blur(4px);
  }
  .ed-badge-ready   { background: rgba(29,50,40,0.88); color: #e6f2ea; border: 1px solid rgba(143,179,141,0.45); }
  .ed-badge-order   { background: rgba(200,109,72,0.92); color: #fff; }
  .ed-badge-green   { background: rgba(20,36,28,0.9); color: #b7d8b5; border: 1px solid rgba(143,179,141,0.5); }
  .ed-badge-sca     { background: rgba(251,247,241,0.92); color: var(--ed-forest); }
  .ed-lot-caption {
    position: absolute; left: 8px; right: 8px; bottom: 7px; z-index: 2;
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    padding: 4px 9px; border-radius: 7px;
    background: rgba(20,15,12,0.78); border: 1px solid rgba(255,255,255,0.12);
    backdrop-filter: blur(5px);
    font-size: 9px; font-weight: 600; color: #f9efe4;
  }
  .ed-lot-media.ed-green-media .ed-lot-caption {
    background: rgba(14,28,18,0.82); border-color: rgba(143,175,138,0.28); color: #e6f3e6;
  }

  .ed-lot-body {
    padding: 14px 15px 15px;
    display: flex; flex-direction: column; gap: 9px; flex: 1;
  }
  .ed-lot-producer {
    font-size: 10px; font-weight: 700; color: var(--ed-terra);
    text-transform: uppercase; letter-spacing: 0.05em;
  }
  .ed-lot-title {
    font-family: 'Cormorant Garamond', serif;
    font-size: 20px; font-weight: 700; line-height: 1.12; margin: 0; cursor: pointer;
  }
  .ed-lot-title:hover { color: var(--ed-terra); }
  .ed-lot-origin { font-size: 11px; color: var(--ed-ink-muted); }
  .ed-lot-notes { display: flex; flex-wrap: wrap; gap: 5px; }
  .ed-note-tag {
    font-size: 9.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px;
    background: rgba(200,109,72,0.11); color: var(--ed-terra-dark);
    border: 1px solid rgba(200,109,72,0.24);
  }
  [data-theme="dark"] .ed-note-tag { color: #f0a788; }
  .ed-tech-tag {
    font-size: 9.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px;
    background: rgba(126,161,124,0.13); color: var(--ed-sage);
    border: 1px solid rgba(126,161,124,0.28);
  }

  .ed-pack-selector { display: grid; grid-template-columns: repeat(auto-fit,minmax(60px,1fr)); gap: 5px; margin-top: 2px; }
  .ed-pack-btn {
    border: 1px solid var(--ed-border); background: var(--ed-cream);
    color: var(--ed-ink); border-radius: 8px; padding: 5px 4px;
    cursor: pointer; text-align: center;
    font-family: 'Montserrat', sans-serif; transition: all 0.13s ease;
  }
  .ed-pack-btn strong { display: block; font-size: 9.5px; }
  .ed-pack-btn span   { display: block; font-size: 8.5px; color: var(--ed-ink-muted); }
  .ed-pack-btn.active { background: var(--ed-forest); color: #f5ede2; border-color: var(--ed-forest); }
  .ed-pack-btn.active span { color: #d6e4db; }
  .ed-pack-btn.active.ed-green-act { background: var(--ed-sage); border-color: var(--ed-sage); color: #102014; }
  .ed-pack-btn.active.ed-green-act span { color: #1e4a24; }
  [data-theme="dark"] .ed-pack-btn.active { background: var(--ed-terra); color: #fff; border-color: var(--ed-terra); }
  [data-theme="dark"] .ed-pack-btn.active.ed-green-act { background: var(--ed-sage); color: #0a1a0d; border-color: var(--ed-sage); }

  .ed-lot-footer {
    margin-top: auto; padding-top: 10px;
    border-top: 1px solid var(--ed-border);
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .ed-lot-price { font-size: 15px; font-weight: 800; color: var(--ed-ink); }
  .ed-lot-price small { display: block; font-size: 9.5px; font-weight: 500; color: var(--ed-ink-muted); }
  .ed-btn-add {
    padding: 8px 12px; border-radius: 10px; border: none;
    background: var(--ed-terra); color: #fff;
    font-family: 'Montserrat', sans-serif; font-size: 10.5px; font-weight: 700;
    cursor: pointer; transition: background 0.14s ease;
  }
  .ed-btn-add:hover { background: var(--ed-terra-dark); }
  .ed-btn-add.in-cart { background: var(--ed-sage); }
  .ed-btn-add.ed-btn-add-green { background: var(--ed-sage); color: #102014; }
  .ed-btn-add.ed-btn-add-green:hover { background: #6a8c68; }

  /* Editorial band: transparencia */
  .ed-editorial-band {
    background: var(--ed-forest); color: #f5ede2;
    padding: 48px 0;
  }
  .ed-editorial-inner { max-width: 1220px; margin: 0 auto; padding: 0 20px; }
  .ed-section-row {
    display: flex; align-items: flex-end; justify-content: space-between;
    gap: 16px; flex-wrap: wrap; margin-bottom: 22px;
  }
  .ed-section-row h2 {
    font-family: 'Cormorant Garamond', serif;
    font-size: clamp(26px,3.4vw,38px); font-weight: 600; margin: 4px 0 0; line-height: 1.08;
  }
  .ed-section-row p { margin: 0; max-width: 48ch; font-size: 12px; color: #b8c4bc; }
  .ed-split-grid {
    display: grid; grid-template-columns: 1.15fr 0.85fr;
    gap: 20px; margin-bottom: 34px;
  }
  .ed-dark-panel {
    background: var(--ed-forest-deep); border: 1px solid rgba(245,237,226,0.14);
    border-radius: 18px; padding: 22px;
  }
  .ed-split-bar {
    display: flex; height: 14px; border-radius: 999px;
    overflow: hidden; margin: 14px 0 10px;
    background: rgba(255,255,255,0.08);
  }
  .ed-split-bar-p { width: 78%; background: var(--ed-terra); }
  .ed-split-bar-l { width: 14%; background: var(--ed-sage); }
  .ed-split-bar-f { width: 8%; background: #e6c588; }
  .ed-split-legend {
    display: grid; grid-template-columns: repeat(3,1fr); gap: 10px; margin-top: 12px;
  }
  .ed-legend-item {
    background: rgba(255,255,255,0.04); border-radius: 12px; padding: 10px 12px;
  }
  .ed-legend-item strong { display: block; font-size: 13px; color: #fff; }
  .ed-legend-item span  { display: block; font-size: 10px; color: #b8c4bc; }

  /* Producers grid */
  .ed-producers-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 16px; }
  .ed-producer-card {
    background: var(--ed-forest-deep); border: 1px solid rgba(245,237,226,0.14);
    border-radius: 16px; overflow: hidden; display: flex; flex-direction: column;
  }
  .ed-producer-photo { height: 160px; overflow: hidden; background: #101d16; }
  .ed-producer-photo img { width: 100%; height: 100%; object-fit: cover; object-position: center 20%; }
  .ed-producer-body { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 6px; }
  .ed-producer-place { font-size: 9.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #a7cba5; }
  .ed-producer-name { font-family: 'Cormorant Garamond', serif; font-size: 20px; font-weight: 600; margin: 0; color: #fff; }
  .ed-producer-quote { margin: 0; font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 15px; color: #e6ddd0; line-height: 1.3; }
  .ed-producer-meta { margin-top: 6px; padding-top: 8px; border-top: 1px solid rgba(245,237,226,0.14); font-size: 10px; color: #b8c4bc; }

  /* Btn estilos */
  .ed-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    padding: 9px 16px; border-radius: 999px;
    font-family: 'Montserrat', sans-serif; font-size: 11px; font-weight: 700;
    text-decoration: none; cursor: pointer; border: 1px solid transparent;
    transition: all 0.16s ease;
  }
  .ed-btn-primary { background: var(--ed-terra); color: #fff; }
  .ed-btn-primary:hover { background: var(--ed-terra-dark); }
  .ed-btn-forest { background: var(--ed-forest); color: #f5ede2; }
  .ed-btn-forest:hover { background: var(--ed-forest-soft); }
  .ed-btn-outline { background: transparent; color: var(--ed-ink); border-color: var(--ed-border); }
  .ed-btn-outline:hover { border-color: var(--ed-terra); color: var(--ed-terra); }

  /* Skeleton */
  @keyframes ed-pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
  .ed-skeleton { animation: ed-pulse 1.6s ease-in-out infinite; }

  /* Toast */
  .ed-toast {
    position: fixed; bottom: 20px; right: 20px;
    background: var(--ed-forest); color: #f5ede2;
    border: 1px solid rgba(255,255,255,0.16);
    padding: 10px 15px; border-radius: 12px;
    font-size: 11.5px; font-weight: 600;
    z-index: 999; opacity: 0; transform: translateY(10px);
    transition: all 0.2s ease; pointer-events: none;
  }
  .ed-toast.show { opacity: 1; transform: translateY(0); }

  /* Responsive */
  @media (max-width: 980px) {
    .ed-hero-grid, .ed-split-grid, .ed-lots-grid, .ed-producers-grid { grid-template-columns: 1fr 1fr; }
    .ed-value-strip { grid-template-columns: 1fr; }
  }
  @media (max-width: 640px) {
    .ed-hero-grid, .ed-split-grid, .ed-lots-grid, .ed-producers-grid { grid-template-columns: 1fr; }
  }
  @media (max-width: 480px) {
    .ed-hero-band { padding: 16px 14px 8px; }
    .ed-market { padding: 8px 14px 32px; }
    .ed-editorial-inner { padding: 0 14px; }
    .ed-filter-toolbar { padding: 10px 12px; }
    .ed-split-legend { grid-template-columns: 1fr; }
    .ed-lot-media { height: 140px; }
    select.ed-select-mobile { font-size: 16px !important; }
  }
`

// ─── Tipos ────────────────────────────────────────────────────────────────────

type AdvFilters = {
  tipo: 'all' | 'verde' | 'negociable' | 'tostado' | 'molido'
  region: string
  variedad: string
  proceso: string
  perfil: string
  presentacion: string
  precioMin: string
  precioMax: string
  orden: 'relevancia' | 'precio_asc' | 'precio_desc'
}

// tipoCafe llega con varios nombres según quién creó el lote (ver TipoCafeONE)
const esVerde = (p: ProductoONE) => p.tipoCafe === 'verde' || p.tipoCafe === 'verde_grano' || p.tipoCafe === 'cafe_verde'
const esMolido = (p: ProductoONE) => !esVerde(p) && (p.presentacion === 'tostado_molido' || p.tipoCafe === 'tostado_molido' || p.tipoCafe === 'molido')

const FOTOS = {
  bolsaDark: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=900&q=80',
  bolsaKraft: 'https://images.unsplash.com/photo-1587049352851-8d4e89133924?auto=format&fit=crop&w=900&q=80',
  molido: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80',
  granos: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=900&q=80',
  verdeVacuo: 'https://images.unsplash.com/photo-1611854779393-1b2da9d400fe?auto=format&fit=crop&w=900&q=80',
  verdeFondo: 'https://images.unsplash.com/photo-1524350876685-274059332603?auto=format&fit=crop&w=900&q=80',
}

function fotoParaProducto(p: ProductoONE): string {
  if (p.tipoCafe === 'verde') return FOTOS.verdeVacuo
  const proc = p.proceso?.toLowerCase() ?? ''
  if (proc === 'natural') return FOTOS.bolsaKraft
  if (proc === 'honey') return FOTOS.granos
  return FOTOS.bolsaDark
}

export type PackOpt = { key: FormatoONE; label: string; priceCents: number }

export function packsParaProducto(p: ProductoONE): PackOpt[] {
  if (p.tipoCafe === 'verde') {
    return [
      { key: '5kg', label: '5 kg', priceCents: calcularPrecioFinal(p.precioBaseKgCents, '5kg') },
      { key: '10kg', label: '10 kg', priceCents: calcularPrecioFinal(p.precioBaseKgCents, '10kg') },
      { key: '1saco', label: '1 saco (60 kg)', priceCents: calcularPrecioFinal(p.precioBaseKgCents, '1saco') },
    ]
  }
  return [
    { key: '250g', label: '250 g', priceCents: calcularPrecioFinal(p.precioBaseKgCents, '250g') },
    { key: '500g', label: '500 g', priceCents: calcularPrecioFinal(p.precioBaseKgCents, '500g') },
    { key: '1kg', label: '1 kg', priceCents: calcularPrecioFinal(p.precioBaseKgCents, '1kg') },
  ]
}

// ─── Lot Card ─────────────────────────────────────────────────────────────────

export function LotCard({
  producto, caf, inCart, qty, selectedPack, onSelectPack, onAgregar, onQuitar, onVerDetalle, puedeComprarVerde,
  variant = 'full',
}: {
  producto: ProductoONE
  caf: CaficultorONE | undefined
  inCart: boolean
  qty: number
  selectedPack: PackOpt
  onSelectPack: (key: FormatoONE) => void
  onAgregar: (p: ProductoONE, fmt: FormatoONE) => void
  onQuitar: (id: string) => void
  onVerDetalle?: (p: ProductoONE) => void
  puedeComprarVerde?: boolean
  /** compact: oculta selector de gramaje y botones de carrito — para home del portal */
  variant?: 'full' | 'compact'
}) {
  const packs = packsParaProducto(producto)
  const foto = fotoParaProducto(producto)
  const isGreen = producto.tipoCafe === 'verde'
  const NORM_PROC: Record<string, string> = { 'lavado': 'Lavado', 'natural': 'Natural', 'honey': 'Honey', 'anaerobico': 'Anaeróbico', 'anaeróbico': 'Anaeróbico' }
  const procesoLabel = NORM_PROC[(producto.proceso ?? '').toLowerCase()] ?? (producto.proceso ?? '')
  const notas = (producto.notasSabor?.length ? producto.notasSabor : (producto as any).notasDeCata) as string[] | undefined
  const humedad = (producto as any).humedad as string | undefined
  const malla = (producto as any).malla as string | undefined
  const cosecha = (producto as any).cosecha as string | undefined ?? producto.cosecha
  const regionLabel = caf?.region ?? producto.caficultorRegion ?? ''
  const altitudVal = producto.altitudMsnm || caf?.altitudMsnm
  const altitud = altitudVal ? `${altitudVal.toLocaleString()} MSNM` : null

  const accentColor = isGreen ? 'var(--ed-sage)' : 'var(--ed-terra)'
  const accentDark = isGreen ? '#102014' : '#fff'

  const headerBg = isGreen
    ? 'linear-gradient(90deg,#1a3022,#1f3a28)'
    : 'linear-gradient(90deg,#2a1a0e,#3a2010)'

  return (
    <article style={{
      background: 'var(--ed-card-bg)', border: '1px solid var(--ed-border)',
      borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column',
      transition: 'box-shadow .2s ease, border-color .2s ease',
    }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = isGreen ? '#8faf8a66' : '#c96e4b66'; e.currentTarget.style.boxShadow = isGreen ? '0 8px 28px -8px #8faf8a44' : '0 8px 28px -8px #c96e4b44' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--ed-border)'; e.currentTarget.style.boxShadow = 'none' }}
    >
      {/* Header pill: proceso · altitud + tipo */}
      <div style={{ background: headerBg, padding: '7px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: accentColor, letterSpacing: '0.08em' }}>
          {procesoLabel}{altitud ? ` · ${altitud}` : ''}
        </span>
        <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 9, fontWeight: 700, color: accentColor, letterSpacing: '0.06em' }}>
          {isGreen ? '🌿 VERDE · AL VACÍO' : '✓ BOLSA VÁLVULA'}
        </span>
      </div>

      {/* Imagen */}
      <div style={{ position: 'relative', height: 160, overflow: 'hidden', background: isGreen ? '#162419' : '#231b17', cursor: 'pointer' }}
        onClick={() => onVerDetalle?.(producto)}>
        <img src={foto} alt={producto.nombre} loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
        <div style={{ position: 'absolute', inset: 0, background: isGreen ? 'linear-gradient(to top,#0e1f1499,transparent 55%)' : 'linear-gradient(to top,#1a0e0899,transparent 55%)' }} />
        {/* Pack tag chip */}
        <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', borderRadius: 6, padding: '4px 8px', display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ fontSize: 11 }}>{isGreen ? '🔒' : '💨'}</span>
          <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 9, fontWeight: 700, color: '#fff', letterSpacing: '0.06em' }}>
            {isGreen ? 'Empaque al vacío · Lote verde' : 'Bolsa con válvula · Tostado'}
          </span>
        </div>
        {/* Caption bottom */}
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 9, fontWeight: 700, color: '#fff', lineHeight: 1.3 }}>
            {isGreen ? (humedad ? `Humedad ${humedad} · Malla 17/18` : 'Grano verde') : [producto.variedad, procesoLabel].filter(Boolean).join(' · ')}
          </div>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#ffffffbb', textAlign: 'right' }}>
            {[regionLabel, altitud].filter(Boolean).join(' · ')}
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        {/* Productor + cosecha */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, color: 'var(--ed-ink-muted)' }}>
            🧑‍🌾 {producto.caficultorNombre}
          </span>
          {cosecha && (
            <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 9, color: 'var(--ed-ink-muted)' }}>
              {cosecha}
            </span>
          )}
        </div>

        {/* Título */}
        <h3 onClick={() => onVerDetalle?.(producto)} style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 16, fontWeight: 700,
          color: 'var(--ed-ink)', margin: 0, lineHeight: 1.25, cursor: 'pointer',
        }}>{producto.nombre}</h3>

        {/* Descripción */}
        <div style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, color: 'var(--ed-ink-muted)', lineHeight: 1.4 }}>
          {isGreen
            ? `${regionLabel} · Malla 17/18`
            : `${regionLabel} · Bolsa de marca con válvula desgasificadora (Tostado)`}
        </div>

        {/* Chips notas / técnicos */}
        {/* rendimiento solo va en ficha técnica B2B (CAL-02) */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {producto.pricingMode === 'NEGOTIABLE' && esVerde(producto) && (
            <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#8faf8a22', border: '1px solid #8faf8a66', color: 'var(--ed-sage)' }}>🤝 Negociable</span>
          )}
          {puedeComprarVerde && esVerde(producto) && (configMuestra(producto)?.stock ?? 0) > 0 && (
            <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#8faf8a22', border: '1px solid #8faf8a66', color: 'var(--ed-sage)' }}>🧪 Muestra disponible</span>
          )}
          {isGreen ? (
            <>
              {humedad && <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--ed-sage)', color: 'var(--ed-sage)' }}>💧 {humedad}</span>}
              {(malla ?? (producto as any).malla) && <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--ed-sage)', color: 'var(--ed-sage)' }}>◈ Malla {malla ?? (producto as any).malla}</span>}
              {notas?.[0] && <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, padding: '2px 8px', borderRadius: 999, background: '#8faf8a22', color: 'var(--ed-sage)' }}>{notas[0]}</span>}
              {producto.kgDisponibles != null && <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 999, border: '1px solid #8faf8a66', color: 'var(--ed-sage)' }}>📦 {producto.kgDisponibles} kg</span>}
            </>
          ) : (
            <>
              {notas?.slice(0, 3).map(n => (
                <span key={n} style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, padding: '2px 8px', borderRadius: 999, background: '#c96e4b18', color: 'var(--ed-terra)' }}>{n}</span>
              ))}
              {producto.kgDisponibles != null && producto.kgDisponibles <= 10 && producto.kgDisponibles > 0 && (
                <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 999, border: '1px solid #c86d4866', color: 'var(--ed-terra)' }}>⚡ Pocas unidades</span>
              )}
              {producto.kgDisponibles === 0 && (
                <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--ed-border)', color: 'var(--ed-ink-muted)' }}>Agotado</span>
              )}
            </>
          )}
        </div>

        {/* Selector de formatos — oculto en compact */}
        {variant === 'full' && (
          <div>
            <div style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 9, color: 'var(--ed-ink-muted)', marginBottom: 5 }}>
              {isGreen ? 'Formato lote verde (Tostadores):' : 'Presentación (Hogar / Barra):'}
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {packs.map(pk => {
                const active = selectedPack.key === pk.key
                return (
                  <button key={pk.key}
                    onClick={e => { e.stopPropagation(); onSelectPack(pk.key) }}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center',
                      padding: '5px 10px', borderRadius: 8,
                      border: `1px solid ${active ? accentColor : 'var(--ed-border)'}`,
                      background: active ? accentColor : 'transparent',
                      color: active ? accentDark : 'var(--ed-ink)',
                      cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                      transition: 'all .15s ease',
                    }}>
                    <strong style={{ fontSize: 11 }}>{pk.label}</strong>
                    <span style={{ fontSize: 10 }}>S/{(pk.priceCents / 100).toFixed(0)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Footer precio + botón */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--ed-border)' }}>
          <div>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--ed-ink)', lineHeight: 1 }}>
              S/ {variant === 'compact'
                ? (packs.find(p => p.key === '250g')?.priceCents ?? selectedPack.priceCents / 100 * 100 / 100).toFixed(0)
                : (selectedPack.priceCents / 100).toFixed(2)}
              <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 400, color: 'var(--ed-ink-muted)', marginLeft: 4 }}>
                {variant === 'compact' ? '/ 250g' : `/ ${selectedPack.label}`}
              </span>
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: 'var(--ed-ink-muted)', marginTop: 2 }}>
              Ref. S/ {(producto.precioBaseKgCents / 100).toFixed(2)}/kg
            </div>
          </div>

          {/* Botón único en compact */}
          {variant === 'compact' && (
            <button
              onClick={e => { e.stopPropagation(); onVerDetalle?.(producto) }}
              style={{
                padding: '6px 14px', borderRadius: 8, border: `1px solid ${accentColor}`,
                background: 'transparent', color: accentColor,
                fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 700,
                cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
              }}
            >Ver lote →</button>
          )}

          {/* Botones solo en full */}
          {variant === 'full' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
              {inCart ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button onClick={e => { e.stopPropagation(); onQuitar(producto.id) }}
                    style={{ width: 30, height: 30, borderRadius: '50%', border: `1px solid ${accentColor}`, background: 'transparent', color: accentColor, fontSize: 18, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>−</button>
                  <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700, color: 'var(--ed-ink)', minWidth: 14, textAlign: 'center' }}>{qty}</span>
                  <button onClick={e => { e.stopPropagation(); onAgregar(producto, selectedPack.key) }}
                    style={{ width: 30, height: 30, borderRadius: '50%', border: `1px solid ${accentColor}`, background: accentColor, color: accentDark, fontSize: 18, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
                </div>
              ) : (
                <button
                  disabled={producto.status !== 'activo'}
                  onClick={e => { e.stopPropagation(); onAgregar(producto, selectedPack.key) }}
                  style={{
                    width: 36, height: 36, borderRadius: '50%',
                    border: `1px solid ${accentColor}`, background: accentColor,
                    color: accentDark, fontSize: 20, fontWeight: 700,
                    cursor: producto.status !== 'activo' ? 'not-allowed' : 'pointer',
                    opacity: producto.status !== 'activo' ? 0.4 : 1,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>+</button>
              )}
              {isGreen && (
                <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 8, color: 'var(--ed-ink-muted)', textAlign: 'right', lineHeight: 1.3 }}>
                  🏢 Solo B2B · requiere RUC
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}


// ─── Caficultores vitrina — aparecen cuando Firestore no tiene perfiles completos ─

const VITRINA_CAFICULTORES: Array<CaficultorONE & { detalle?: string }> = [
  {
    id: '_vitrina_aydee',
    nombre: 'Aydee Rojas Saldívar',
    foto: 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1778767831/aydeFinca_rm5arr.jpg',
    region: 'Cajamarca',
    distrito: 'Jaén',
    altitudMsnm: 1500,
    historia: 'Siempre vendía pergamino al acopiador y esperaba que me pagara. Con TunayWasi, el dinero ya estaba apartado antes de despachar. Es otra cosa.',
    activo: true,
    createdAt: '',
    detalle: 'Caturra · Geisha · 1500 msnm',
  },
  {
    id: '_vitrina_darlyn',
    nombre: 'Darlyn John Sánchez Hilario',
    foto: 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1796967194/nsvpy2bcmkcrzoulk4z6.png',
    region: 'Pasco',
    distrito: 'Oxapampa',
    altitudMsnm: 1800,
    historia: 'El lote Las Travesuras de Milán sacó 88 puntos y la compró HELEN COFFEE. Este café merece llegar directamente al que lo va a apreciar.',
    activo: true,
    createdAt: '',
    scoreConfianza: 4.9,
    totalCalificaciones: 7,
    detalle: 'Geisha Honey · 88 SCA',
  },
  {
    id: '_vitrina_jose',
    nombre: 'Jose Antonio Rever Cruz',
    foto: undefined as any,
    region: 'Junín',
    distrito: 'Chanchamayo',
    altitudMsnm: 1800,
    historia: 'Somos la tercera generación. La abuela María fue quien introdujo el café — tostaba en ollas y sartenes. Con mi hija recorrimos el mundo buscando café.',
    activo: true,
    createdAt: '',
    detalle: 'Geisha Lavado · 3ra generación',
  },
]

/** ?tipo=negociable: el catálogo llega filtrado desde «Nueva negociación». */
const urlNegociable = () => new URLSearchParams(window.location.search).get('tipo') === 'negociable'

// ─── Componente principal ─────────────────────────────────────────────────────

export const CatalogoPublicoV2: React.FC<CatalogoProps> = ({
  onSeleccionar,
  carritoCount = 0,
  totalCarritoCents = 0,
  carritoProductoIds = new Set(),
  carritoQtyPorId = new Map(),
  onIrAlCheckout,
  onQuitarDeCarrito,
  isDemo = false,
  rolUsuario = null,
  estadoAprobacionB2B = null,
  userUid = null,
  onSolicitarCotizacion,
}) => {
  void carritoCount; void totalCarritoCents; void onIrAlCheckout
  const puedeComprarVerde = rolUsuario === 'buyer_b2b' && estadoAprobacionB2B === 'APPROVED'
  const [productos, setProductos] = useState<ProductoONE[]>([])
  const [caficultores, setCaficultores] = useState<Map<string, CaficultorONE>>(new Map())
  const [loading, setLoading] = useState(true)
  const [productoDetalle, setProductoDetalle] = useState<ProductoONE | null>(null)
  const [detalleFormato, setDetalleFormato] = useState('1kg')
  const [detalleCantidad, setDetalleCantidad] = useState(1)

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [adv, setAdv] = useState<AdvFilters>(() => ({
    tipo: urlNegociable() ? 'negociable' : 'all', region: 'all', variedad: 'all', proceso: 'all',
    perfil: 'all', presentacion: 'all', precioMin: '', precioMax: '',
    orden: 'relevancia',
  }))
  const negociables = adv.tipo === 'negociable'
  // La URL sigue al filtro, para que recargar o volver del detalle lo conserve.
  useEffect(() => {
    if (productoDetalle || urlNegociable() === negociables) return
    const q = new URLSearchParams(window.location.search)
    if (q.has('detalle')) return
    if (negociables) q.set('tipo', 'negociable')
    else q.delete('tipo')
    const qs = q.toString()
    window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : ''))
  }, [negociables, productoDetalle])

  const [selectedPacks, setSelectedPacks] = useState<Record<string, FormatoONE>>({})

  // Filtro por caficultor (?caficultor=<id>), llega desde su perfil público.
  // Filtra en memoria los productos ya cargados: no agrega lecturas a Firestore.
  const [filtroCaf, setFiltroCaf] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get('caficultor')
  )
  // Al llegar filtrado, ir directo a la sección de lotes (la cabecera del filtro queda a la vista)
  useEffect(() => {
    if (!(filtroCaf || negociables) || loading || productoDetalle) return
    requestAnimationFrame(() => document.getElementById('ed-mercado')?.scrollIntoView({ block: 'start' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, productoDetalle])
  const quitarFiltroCaf = () => {
    setFiltroCaf(null)
    const q = new URLSearchParams(window.location.search)
    q.delete('caficultor')
    const qs = q.toString()
    window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : ''))
  }

  const [toast, setToast] = useState('')
  const [toastVis, setToastVis] = useState(false)
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout>>()

  // Inyectar clase ed-mode en <html> y CSS global para alinear el header con la paleta editorial
  useEffect(() => {
    const styleId = 'ed-global-style'
    document.documentElement.classList.add('ed-mode')
    if (!document.getElementById(styleId)) {
      const el = document.createElement('style')
      el.id = styleId
      el.textContent = CSS_GLOBAL
      document.head.appendChild(el)
    }
    return () => {
      document.documentElement.classList.remove('ed-mode')
      document.getElementById(styleId)?.remove()
    }
  }, [])

  const showToast = (msg: string) => {
    setToast(msg)
    setToastVis(true)
    clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastVis(false), 2600)
  }

  useEffect(() => {
    if (isDemo) { setLoading(false); return }
    Promise.all([fetchProductos(), fetchCaficultores().catch(() => [])])
      .then(([prods, cafs]) => {
        const activos = prods.filter(p =>
          (p.status === 'activo' || p.status === 'agotado') &&
          !/\bqa\b|test|e2e|prueba|demo/i.test(p.nombre ?? '') &&
          !/\bqa\b|test|e2e|prueba|demo/i.test((p as any).caficultorNombre ?? '')
        )
        // Mocks preview lotes verdes — se muestran solo si no hay ningún verde real
        const hayVerdes = activos.some(esVerde)
        const mockVerdes: ProductoONE[] = hayVerdes ? [] : [
          {
            id: '__mock_verde_1', caficultorId: '__mock_caf_1',
            caficultorNombre: 'Jorge Quispe Herrera', caficultorRegion: 'Cajamarca',
            nombre: 'Gesha Lavado Verde — Microlote Jaén',
            variedad: 'Gesha', proceso: 'lavado' as any, presentacion: 'tostado_grano' as any,
            tipoCafe: 'verde', nivelTueste: 'medio' as any,
            altitudMsnm: 1900, cosecha: '05/2025',
            notasSabor: ['Flor de azahar', 'Melocotón', 'Té verde'],
            descripcion: 'Microlote Gesha en proceso lavado. Malla 17/18, humedad 10.8%, rendimiento 83%.',
            notaReferencial: 'Puntaje referencial — certificación independiente próximamente',
            puntajeReferencial: 88,
            costos: { costoTuesteKgCents: 0, costoBolsaUndCents: 0, margenPct: 20 },
            precioBaseKgCents: 3800,
            kgDisponibles: 69, kgReservados: 0,
            status: 'activo',
            fotos: [], foto: '',
            createdAt: '2025-01-01',
            humedad: '10.8%', rendimiento: '83%', scaScore: 88,
          } as any,
          {
            id: '__mock_verde_2', caficultorId: '__mock_caf_2',
            caficultorNombre: 'Ayde Rojas Castro', caficultorRegion: 'Amazonas',
            nombre: 'Bourbon Natural Verde — Lote Finca El Mirador',
            variedad: 'Bourbon', proceso: 'natural' as any, presentacion: 'tostado_grano' as any,
            tipoCafe: 'verde', nivelTueste: 'medio' as any,
            altitudMsnm: 1750, cosecha: '06/2025',
            notasSabor: ['Chocolate negro', 'Fresa', 'Panela'],
            descripcion: 'Bourbon natural en bolsas selladas al vacío. Malla 17/18, humedad 11.2%.',
            notaReferencial: 'Puntaje referencial — certificación independiente próximamente',
            puntajeReferencial: 85.5,
            costos: { costoTuesteKgCents: 0, costoBolsaUndCents: 0, margenPct: 20 },
            precioBaseKgCents: 2800,
            kgDisponibles: 150, kgReservados: 0,
            status: 'activo',
            fotos: [], foto: '',
            createdAt: '2025-01-01',
            humedad: '11.2%', rendimiento: '80%', scaScore: 85.5,
          } as any,
          {
            id: '__mock_verde_3', caficultorId: '__mock_caf_1',
            caficultorNombre: 'Jorge Quispe Herrera', caficultorRegion: 'Cajamarca',
            nombre: 'Caturra Anaeróbico Verde — Reserva San Ignacio',
            variedad: 'Caturra', proceso: 'anaerobico' as any, presentacion: 'tostado_grano' as any,
            tipoCafe: 'verde', nivelTueste: 'medio' as any,
            altitudMsnm: 2050, cosecha: '04/2025',
            notasSabor: ['Maracuyá', 'Canela', 'Durazno'],
            descripcion: 'Fermentación anaeróbica 72h. Malla 18, humedad 10.5%, rendimiento 85%.',
            notaReferencial: 'Puntaje referencial — certificación independiente próximamente',
            puntajeReferencial: 87,
            costos: { costoTuesteKgCents: 0, costoBolsaUndCents: 0, margenPct: 20 },
            precioBaseKgCents: 4200,
            kgDisponibles: 30, kgReservados: 0,
            status: 'activo',
            fotos: [], foto: '',
            createdAt: '2025-01-01',
            humedad: '10.5%', rendimiento: '85%', scaScore: 87,
          } as any,
        ]
        const todosActivos = [...activos, ...mockVerdes]
        setProductos(todosActivos)
        const cafMap = new Map<string, CaficultorONE>()
        cafs.forEach(c => {
          if (!/\bqa\b|test|e2e|prueba|demo/i.test(c.nombre ?? '')) {
            cafMap.set(c.id, c)
          }
        })
        setCaficultores(cafMap)
        const packs: Record<string, FormatoONE> = {}
        todosActivos.forEach(p => {
          const pp = packsParaProducto(p)
          packs[p.id] = pp[0].key
        })
        setSelectedPacks(packs)
        // Abrir detalle si la URL trae ?detalle=<id>
        const idDetalle = new URLSearchParams(window.location.search).get('detalle')
        if (idDetalle) {
          const prod = todosActivos.find(p => p.id === idDetalle)
          if (prod) setProductoDetalle(prod)
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [isDemo])

  // Carga inmediata del detalle si la URL trae ?detalle=<id> al entrar directo
  useEffect(() => {
    const idDetalle = new URLSearchParams(window.location.search).get('detalle')
    if (!idDetalle || isDemo) return
    fetchProducto(idDetalle)
      .then(p => { setProductoDetalle(p); setDetalleFormato('1kg'); setDetalleCantidad(1) })
      .catch(() => {/* no encontrado — se ignora, el catálogo cargará normal */})
  }, [isDemo])

  useEffect(() => {
    const onNav = (e: PopStateEvent) => {
      if (e.state?.detalleProductoV2) {
        setProductoDetalle(e.state.detalleProductoV2)
        setDetalleFormato('1kg')
        setDetalleCantidad(1)
      } else {
        // botón atrás del browser — leer ?detalle= de la URL actual
        const id = new URLSearchParams(window.location.search).get('detalle')
        if (id) fetchProducto(id).then(p => { setProductoDetalle(p); setDetalleFormato('1kg'); setDetalleCantidad(1) }).catch(() => {})
        else {
          setProductoDetalle(null)
          const tipo = urlNegociable()
          setAdv(a => tipo === (a.tipo === 'negociable') ? a : { ...a, tipo: tipo ? 'negociable' : 'all' })
        }
      }
    }
    window.addEventListener('popstate', onNav)
    return () => window.removeEventListener('popstate', onNav)
  }, [])

  const handleVerDetalle = (p: ProductoONE) => {
    setProductoDetalle(p)
    setDetalleFormato('1kg')
    setDetalleCantidad(1)
    window.history.pushState({ detalleProductoV2: p }, '', `/catalogo-v2?detalle=${encodeURIComponent(p.id)}`)
    window.scrollTo(0, 0)
  }

  const productosFiltrados = useMemo(() => {
    let result = productos.filter(p => {
      if (filtroCaf && p.caficultorId !== filtroCaf) return false
      const caf = caficultores.get(p.caficultorId)
      // Tipo
      if (adv.tipo === 'verde' && !esVerde(p)) return false
      if (adv.tipo === 'negociable' && (!esNegociable(p) || p.id.startsWith('__mock_'))) return false
      if (adv.tipo === 'tostado' && (esVerde(p) || esMolido(p))) return false  // Tostado = en grano (TYPE_B); molido va aparte
      if (adv.tipo === 'molido' && !esMolido(p)) return false
      // Región
      if (adv.region !== 'all' && caf?.region !== adv.region) return false
      // Variedad
      if (adv.variedad !== 'all' && (p.variedad ?? '') !== adv.variedad) return false
      // Proceso (normalizar antes de comparar)
      if (adv.proceso !== 'all') {
        const NORM_P: Record<string, string> = { 'lavado': 'Lavado', 'natural': 'Natural', 'honey': 'Honey', 'anaerobico': 'Anaeróbico', 'anaeróbico': 'Anaeróbico' }
        const rawProc = (p.proceso ?? '').trim().toLowerCase()
        const normProc = NORM_P[rawProc] ?? (p.proceso ?? '')
        if (normProc !== adv.proceso) return false
      }
      // Perfil de taza
      if (adv.perfil !== 'all') {
        const notas: string[] = p.notasSabor ?? (p as any).notasDeCata ?? []
        const perfilMap: Record<string, string[]> = {
          'floral': ['floral', 'jazmín', 'rosa', 'azahar'],
          'frutal': ['frutal', 'fresa', 'mango', 'maracuyá', 'cítrico', 'cereza'],
          'chocolate': ['chocolate', 'nuez', 'cacao', 'almendra'],
          'caramelo': ['caramelo', 'miel', 'panela', 'dulce'],
        }
        const keywords = perfilMap[adv.perfil] ?? []
        const hayPerfil = notas.some(n => keywords.some(k => n.toLowerCase().includes(k)))
        if (!hayPerfil) return false
      }
      // Presentación
      if (adv.presentacion !== 'all') {
        const packs = packsParaProducto(p)
        if (!packs.some(pk => pk.label.replace(' ', '') === adv.presentacion.replace(' ', ''))) return false
      }
      // Precio/kg
      const precioKg = p.precioBaseKgCents / 100
      if (adv.precioMin !== '' && precioKg < Number(adv.precioMin)) return false
      if (adv.precioMax !== '' && precioKg > Number(adv.precioMax)) return false
      return true
    })
    // Orden
    if (adv.orden === 'precio_asc') result = [...result].sort((a, b) => a.precioBaseKgCents - b.precioBaseKgCents)
    if (adv.orden === 'precio_desc') result = [...result].sort((a, b) => b.precioBaseKgCents - a.precioBaseKgCents)
    return result
  }, [productos, caficultores, adv, filtroCaf])

  const grupos = useMemo(() => {
    const NORM: Record<string, string> = {
      'lavado': 'Lavado', 'natural': 'Natural', 'honey': 'Honey',
      'anaerobico': 'Anaeróbico', 'anaeróbico': 'Anaeróbico',
    }
    const g: Record<string, ProductoONE[]> = {}
    productosFiltrados.forEach(p => {
      const raw = (p.proceso ?? 'Otros').trim()
      const key = NORM[raw.toLowerCase()] ?? (raw.charAt(0).toUpperCase() + raw.slice(1))
      if (!g[key]) g[key] = []
      g[key].push(p)
    })
    return g
  }, [productosFiltrados])

  const ORDEN_PROCESO = ['Lavado', 'Natural', 'Honey', 'Anaeróbico']
  const SUBTITULO_PROCESO: Record<string, string> = {
    'Lavado': 'Perfil limpio, acidez definida',
    'Natural': 'Cuerpo envolvente y notas frutales de parcela',
    'Honey': 'Dulzor equilibrado y textura sedosa',
    'Anaeróbico': 'Fermentación controlada, perfil complejo',
  }
  const TITULO_GRUPO: Record<string, string> = {
    'Lavado': 'Lotes lavados',
    'Natural': 'Lotes naturales',
    'Honey': 'Lotes honey',
    'Anaeróbico': 'Lotes anaeróbicos',
  }
  const grupoKeys = [
    ...ORDEN_PROCESO.filter(k => grupos[k]?.length),
    ...Object.keys(grupos).filter(k => !ORDEN_PROCESO.includes(k) && grupos[k]?.length),
  ]

  const handleSelectPack = (productoId: string, fmt: FormatoONE) => {
    setSelectedPacks(prev => ({ ...prev, [productoId]: fmt }))
  }

  const handleAgregar = (p: ProductoONE, fmt: FormatoONE) => {
    onSeleccionar?.(p, fmt)
    showToast(`Agregado: ${p.nombre.split(' — ')[0]}`)
  }

  const handleQuitar = (id: string) => {
    onQuitarDeCarrito?.(id)
    showToast('Quitado del carrito')
  }

  const resetFiltros = () => {
    setAdv({ tipo: 'all', region: 'all', variedad: 'all', proceso: 'all', perfil: 'all', presentacion: 'all', precioMin: '', precioMax: '', orden: 'relevancia' })
  }

  // MUE-01: solo una empresa aprobada ve y pide muestras.
  const negocioMuestras = rolUsuario === 'buyer_b2b' && estadoAprobacionB2B === 'APPROVED' ? userUid ?? null : null

  if (productoDetalle) {
    return (
      <>
        <style>{CSS_GLOBAL + CSS}</style>
        <DetalleProductoInline
          producto={productoDetalle}
          productos={productos}
          formato={detalleFormato}
          cantidad={detalleCantidad}
          toastMsg={null}
          onVolver={() => {
            setProductoDetalle(null)
            window.history.pushState({}, '', '/catalogo-v2')
          }}
          onSetFormato={setDetalleFormato}
          onSetCantidad={setDetalleCantidad}
          onAgregar={(p, fmt, qty) => { onSeleccionar?.(p, fmt, qty); showToast(`Agregado: ${p.nombre.split(' — ')[0]}`) }}
          onVerOtro={p => { setProductoDetalle(p); setDetalleFormato('1kg'); setDetalleCantidad(1); window.scrollTo(0, 0) }}
          negocioMuestras={negocioMuestras}
          // Solo en lotes negociables: el panel mayorista de precio fijo aún agrega 1 kg sea cual sea la cantidad elegida.
          {...(productoDetalle.pricingMode === 'NEGOTIABLE' ? { rolUsuario, estadoAprobacionB2B, userUid, onSolicitarCotizacion } : {})}
        />
      </>
    )
  }

  return (
    <>
      <style>{CSS_GLOBAL + CSS}</style>

      <div className="ed-wrap">

        {/* Hero band */}
        <section className="ed-hero-band" id="ed-catalogo">
          <div className="ed-hero-grid">
            <div className="ed-hero-main">
              <div>
                <div className="ed-eyebrow">Marketplace de origen · Perú</div>
                <h1 className="ed-hero-title">Café de especialidad <em>directo del productor.</em></h1>
                <p className="ed-hero-sub">
                  Compras exactamente lo que el caficultor cosechó. Cada lote muestra su origen, variedad, proceso y nivel de evidencia verificado — sin mezclas genéricas. Incluye grano verde empacado al vacío para tostadores. Tu pago queda protegido hasta confirmar la entrega.
                </p>
              </div>
              <div className="ed-hero-cta-row">
                <button className="ed-btn ed-btn-primary" onClick={() => document.getElementById('ed-mercado')?.scrollIntoView({ behavior: 'smooth' })}>
                  Explorar lotes disponibles
                </button>
                <button className="ed-btn ed-btn-forest" onClick={() => document.getElementById('ed-transparencia')?.scrollIntoView({ behavior: 'smooth' })}>
                  ¿Cómo va cada sol?
                </button>
              </div>
            </div>

            <aside className="ed-hero-model">
              <div>
                <div className="ed-eyebrow" style={{ color: '#e39a7a' }}>Modelo de intermediación transparente</div>
                <h2 className="ed-model-title">Dueño del lote, pago seguro y comisión solo al cerrar</h2>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  ['1. El caficultor es dueño de su lote', 'Define variedad, proceso, disponibilidad y formatos.'],
                  ['2. Pago seguro para ambos', 'Tu plata queda retenida hasta confirmar la entrega; el caficultor cobra al cerrar.'],
                  ['3. Formatos para casa y negocios', 'Bolsas con válvula para consumo y lotes en verde para tostadores.'],
                ].map(([title, desc]) => (
                  <div key={title} className="ed-model-point">
                    <strong>{title}</strong>
                    <span>{desc}</span>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </section>

        {/* Value strip */}
        <div className="ed-value-strip">
          {[
            ['☕', 'Listo para envío', 'Lotes ya empacados listos para despachar.'],
            ['🌿', 'Grano verde para negocios', 'Lotes con humedad y malla para tostadores.'],
            ['🤝', 'Comisión por operación finalizada', 'El ingreso principal del lote va al caficultor.'],
          ].map(([icon, title, desc]) => (
            <div key={title} className="ed-value-pill">
              <div style={{ fontSize: 16, lineHeight: 1.2 }}>{icon}</div>
              <div>
                <strong>{title}</strong>
                <span>{desc}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Marketplace */}
        <main className="ed-market" id="ed-mercado" style={{ scrollMarginTop: 96 }}>
          <div className="ed-market-head">
            <div>
              {negociables && rolUsuario === 'buyer_b2b' && (
                <button onClick={() => navigate(RUTA_OFERTAS_NEGOCIO)} style={{ background: 'none', border: 'none', padding: '4px 0', marginBottom: 6, cursor: 'pointer', color: 'var(--ed-terra)', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700 }}>
                  ← Mis Ofertas
                </button>
              )}
              <div className="ed-eyebrow">{negociables ? 'Café verde con precio negociable' : 'Catálogo activo del marketplace'}</div>
              <h2>{negociables ? 'Elige un lote para negociar' : 'Lotes publicados por caficultores'}</h2>
            </div>
            <div className="ed-market-meta">
              {productosFiltrados.length} lotes visibles
            </div>
          </div>

          {filtroCaf && (() => {
            const caf = caficultores.get(filtroCaf)
            const nombre = caf?.nombre ?? productos.find(p => p.caficultorId === filtroCaf)?.caficultorNombre ?? 'Caficultor'
            return (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
                background: 'var(--ed-card, var(--tw-card))', border: '1px solid var(--ed-border)',
                borderRadius: 12, padding: '10px 14px', marginBottom: 14, fontFamily: 'Montserrat, sans-serif',
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ed-sage)' }}>
                    Lotes de
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ed-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {nombre}{caf?.region ? <span style={{ fontWeight: 500, opacity: 0.7 }}> · {caf.region}</span> : null}
                  </div>
                  <a href={`/caficultor/${encodeURIComponent(filtroCaf)}`}
                    onClick={e => { e.preventDefault(); navigate(`/caficultor/${encodeURIComponent(filtroCaf)}`) }}
                    style={{ fontSize: 11, fontWeight: 700, color: 'var(--ed-terra)', textDecoration: 'none' }}>
                    Ver perfil →
                  </a>
                </div>
                <button onClick={quitarFiltroCaf} title="Ver todo el catálogo" style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
                  padding: '6px 12px', borderRadius: 999, border: '1px solid var(--ed-terra)',
                  background: 'transparent', color: 'var(--ed-terra)', fontSize: 12, fontWeight: 700,
                  cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                }}>
                  🌱 {nombre.split(' ')[0]} ✕
                </button>
              </div>
            )
          })()}

          {/* Panel de filtros avanzados */}
          {(() => {
            const EYEBROW: React.CSSProperties = { fontFamily: 'Bowlby One SC, sans-serif', fontSize: 9, letterSpacing: '0.28em', color: 'var(--ed-terra)', marginBottom: 6, display: 'block' }
            const chipStyle = (active: boolean): React.CSSProperties => ({
              fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: active ? 700 : 500,
              padding: '5px 14px', borderRadius: 999, border: `1px solid ${active ? 'var(--ed-terra)' : 'var(--ed-border)'}`,
              background: active ? 'var(--ed-terra)' : 'transparent',
              color: active ? '#fff' : 'var(--ed-ink)', cursor: 'pointer', whiteSpace: 'nowrap' as const,
              transition: 'all .18s ease',
            })
            const row: React.CSSProperties = { display: 'flex', alignItems: 'center', flexWrap: 'wrap' as const, gap: 6, marginBottom: 10 }

            // filtros activos (excluyendo defaults)
            const activeChips: { label: string; clear: () => void }[] = []
            if (adv.tipo !== 'all') activeChips.push({ label: { verde: '🌿 Verde', negociable: '🤝 Verde negociable', tostado: '☕ Tostado', molido: '🫘 Molido' }[adv.tipo] ?? adv.tipo, clear: () => setAdv(a => ({ ...a, tipo: 'all' })) })
            if (adv.region !== 'all') activeChips.push({ label: adv.region, clear: () => setAdv(a => ({ ...a, region: 'all' })) })
            if (adv.variedad !== 'all') activeChips.push({ label: adv.variedad, clear: () => setAdv(a => ({ ...a, variedad: 'all' })) })
            if (adv.proceso !== 'all') activeChips.push({ label: adv.proceso, clear: () => setAdv(a => ({ ...a, proceso: 'all' })) })
            if (adv.perfil !== 'all') activeChips.push({ label: { floral: '🌸 Floral', frutal: '🍓 Frutal', chocolate: '🍫 Chocolate', caramelo: '🍯 Caramelo' }[adv.perfil] ?? adv.perfil, clear: () => setAdv(a => ({ ...a, perfil: 'all' })) })
            if (adv.presentacion !== 'all') activeChips.push({ label: adv.presentacion, clear: () => setAdv(a => ({ ...a, presentacion: 'all' })) })

            return (
              <div style={{ marginBottom: 24 }}>
                {/* Barra superior: botón + chips activos */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: filtersOpen ? 16 : 0 }}>
                  <button
                    onClick={() => setFiltersOpen(o => !o)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 8,
                      fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700,
                      color: filtersOpen ? '#fff' : 'var(--ed-ink)',
                      background: filtersOpen ? 'var(--ed-terra)' : 'var(--ed-card-bg)',
                      border: `1px solid ${filtersOpen ? 'var(--ed-terra)' : 'var(--ed-border)'}`,
                      borderRadius: 999, padding: '7px 16px', cursor: 'pointer',
                    }}
                  >
                    🎛️ Filtros avanzados
                    {activeChips.length > 0 && (
                      <span style={{ background: '#fff', color: 'var(--ed-terra)', borderRadius: 999, fontSize: 10, fontWeight: 800, padding: '1px 7px', marginLeft: 2 }}>
                        {activeChips.length}
                      </span>
                    )}
                    <span style={{ fontSize: 9 }}>{filtersOpen ? '▴' : '▾'}</span>
                  </button>

                  {activeChips.map(c => (
                    <button key={c.label} onClick={c.clear} style={{
                      fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 500,
                      padding: '5px 12px', borderRadius: 999,
                      border: '1px solid var(--ed-terra)', background: 'transparent',
                      color: 'var(--ed-terra)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5,
                    }}>
                      {c.label} <span style={{ fontSize: 10, opacity: 0.7 }}>×</span>
                    </button>
                  ))}

                  {activeChips.length > 0 && (
                    <button onClick={resetFiltros} style={{
                      fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 500,
                      background: 'none', border: 'none', color: 'var(--ed-ink-muted)',
                      cursor: 'pointer', textDecoration: 'underline', padding: '5px 4px',
                    }}>
                      Limpiar
                    </button>
                  )}
                </div>

                {/* Panel expandido */}
                {filtersOpen && (
                  <div style={{ background: 'var(--ed-card-bg)', border: '1px solid var(--ed-border)', borderRadius: 12, padding: '18px 20px' }}>

                    {/* Tipo */}
                    <div style={{ marginBottom: 12 }}>
                      <span style={EYEBROW}>TIPO</span>
                      <div style={row}>
                        {([['all', 'Todos'], ['verde', '🌿 Verde'], ['negociable', '🤝 Verde negociable'], ['tostado', '☕ Tostado'], ['molido', '🫘 Molido']] as const).map(([v, l]) => (
                          <button key={v} style={chipStyle(adv.tipo === v)} onClick={() => setAdv(a => ({ ...a, tipo: v }))}>{l}</button>
                        ))}
                      </div>
                    </div>

                    {/* Región */}
                    <div style={{ marginBottom: 12 }}>
                      <span style={EYEBROW}>REGIÓN / ORIGEN</span>
                      <div style={row}>
                        {(['all', 'Cajamarca', 'Cusco', 'Puno', 'San Martín', 'Huánuco', 'Junín', 'Amazonas', 'Pasco'] as const).map(v => (
                          <button key={v} style={chipStyle(adv.region === v)} onClick={() => setAdv(a => ({ ...a, region: v }))}>{v === 'all' ? 'Todos' : v}</button>
                        ))}
                      </div>
                    </div>

                    {/* Variedad */}
                    <div style={{ marginBottom: 12 }}>
                      <span style={EYEBROW}>VARIEDAD</span>
                      <div style={row}>
                        {(['all', 'Gesha', 'Bourbon', 'Caturra', 'Typica', 'Pache'] as const).map(v => (
                          <button key={v} style={chipStyle(adv.variedad === v)} onClick={() => setAdv(a => ({ ...a, variedad: v }))}>{v === 'all' ? 'Todas' : v}</button>
                        ))}
                      </div>
                    </div>

                    {/* Proceso */}
                    <div style={{ marginBottom: 12 }}>
                      <span style={EYEBROW}>PROCESO</span>
                      <div style={row}>
                        {(['all', 'Lavado', 'Natural', 'Honey', 'Anaeróbico'] as const).map(v => (
                          <button key={v} style={chipStyle(adv.proceso === v)} onClick={() => setAdv(a => ({ ...a, proceso: v }))}>{v === 'all' ? 'Todo proceso' : v}</button>
                        ))}
                      </div>
                    </div>

                    {/* Perfil de taza */}
                    <div style={{ marginBottom: 12 }}>
                      <span style={EYEBROW}>PERFIL DE TAZA</span>
                      <div style={row}>
                        {([['all', 'Todos'], ['floral', '🌸 Floral'], ['frutal', '🍓 Frutal'], ['chocolate', '🍫 Chocolate/Nuez'], ['caramelo', '🍯 Caramelo/Miel']] as const).map(([v, l]) => (
                          <button key={v} style={chipStyle(adv.perfil === v)} onClick={() => setAdv(a => ({ ...a, perfil: v }))}>{l}</button>
                        ))}
                      </div>
                    </div>

                    {/* Presentación */}
                    <div style={{ marginBottom: 12 }}>
                      <span style={EYEBROW}>PRESENTACIÓN / EMPAQUE</span>
                      <div style={row}>
                        {(['all', '250g', '500g', '1 kg', '5 kg', 'Saco 30 kg', 'Saco 69 kg'] as const).map(v => (
                          <button key={v} style={chipStyle(adv.presentacion === v)} onClick={() => setAdv(a => ({ ...a, presentacion: v }))}>{v === 'all' ? 'Todas' : v}</button>
                        ))}
                      </div>
                    </div>

                    {/* Precio + Ordenar en fila */}
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 40, flexWrap: 'wrap' }}>
                      <div>
                        <span style={EYEBROW}>PRECIO / KG (S/)</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input type="number" placeholder="Mín" value={adv.precioMin}
                            onChange={e => setAdv(a => ({ ...a, precioMin: e.target.value }))}
                            style={{ width: 72, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--ed-border)', background: 'var(--ed-bg)', color: 'var(--ed-ink)', fontFamily: 'Montserrat, sans-serif', fontSize: 16 }} />
                          <span style={{ color: 'var(--ed-ink-muted)' }}>–</span>
                          <input type="number" placeholder="Máx" value={adv.precioMax}
                            onChange={e => setAdv(a => ({ ...a, precioMax: e.target.value }))}
                            style={{ width: 72, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--ed-border)', background: 'var(--ed-bg)', color: 'var(--ed-ink)', fontFamily: 'Montserrat, sans-serif', fontSize: 16 }} />
                        </div>
                      </div>
                      <div style={{ marginLeft: 'auto' }}>
                        <span style={EYEBROW}>ORDENAR</span>
                        <select value={adv.orden} onChange={e => setAdv(a => ({ ...a, orden: e.target.value as AdvFilters['orden'] }))}
                          style={{ padding: '7px 12px', borderRadius: 6, border: '1px solid var(--ed-border)', background: 'var(--ed-card-bg)', color: 'var(--ed-ink)', fontFamily: 'Montserrat, sans-serif', fontSize: 13, cursor: 'pointer' }}>
                          <option value="relevancia">Relevancia</option>
                          <option value="precio_asc">Precio ↑</option>
                          <option value="precio_desc">Precio ↓</option>
                        </select>
                      </div>
                    </div>

                  </div>
                )}
              </div>
            )
          })()}

          {/* Skeletons */}
          {loading && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16 }}>
              {[0, 1, 2, 3, 4, 5].map(i => (
                <div key={i} className="ed-skeleton" style={{
                  height: 300, background: 'var(--ed-card-bg)',
                  border: '1px solid var(--ed-border)', borderRadius: 16,
                }} />
              ))}
            </div>
          )}

          {/* Groups */}
          {!loading && grupoKeys.map(proceso => (
            <div key={proceso} className="ed-cat-block">
              <div className="ed-cat-header">
                <h3 className="ed-cat-title">{TITULO_GRUPO[proceso] ?? `Lotes ${proceso}`}</h3>
                <span className="ed-cat-sub">{SUBTITULO_PROCESO[proceso] ?? ''}</span>
              </div>
              <div className="ed-lots-grid">
                {grupos[proceso].map(p => {
                  const packKey = selectedPacks[p.id] ?? packsParaProducto(p)[0].key
                  const packOpts = packsParaProducto(p)
                  const selectedOpt = packOpts.find(pk => pk.key === packKey) ?? packOpts[0]
                  return (
                    <LotCard
                      key={p.id}
                      producto={p}
                      caf={caficultores.get(p.caficultorId)}
                      inCart={carritoProductoIds.has(p.id)}
                      qty={carritoQtyPorId.get(p.id) ?? 0}
                      selectedPack={selectedOpt}
                      onSelectPack={fmt => handleSelectPack(p.id, fmt)}
                      onAgregar={handleAgregar}
                      onQuitar={handleQuitar}
                      onVerDetalle={handleVerDetalle}
                      puedeComprarVerde={puedeComprarVerde}
                    />
                  )
                })}
              </div>
            </div>
          ))}

          {/* Empty state */}
          {!loading && grupoKeys.length === 0 && (
            <div style={{
              background: 'var(--ed-card-bg)', border: '1px solid var(--ed-border)',
              borderRadius: 16, padding: '48px 24px', textAlign: 'center',
            }}>
              <p style={{ margin: '0 0 12px', fontWeight: 700, fontSize: 15, color: 'var(--ed-ink)' }}>
                No hay lotes con esa combinación de filtros.
              </p>
              <button className="ed-btn ed-btn-outline" onClick={resetFiltros}>
                Ver todos los lotes
              </button>
            </div>
          )}
        </main>

        {/* Editorial band: transparencia */}
        <section className="ed-editorial-band" id="ed-transparencia">
          <div className="ed-editorial-inner">
            <div className="ed-section-row">
              <div>
                <div className="ed-eyebrow" style={{ color: '#e39a7a' }}>Transparencia del modelo</div>
                <h2>¿Cómo se mueve el valor en cada operación?</h2>
              </div>
              <p>
                Cada caficultor fija su lote y publica sus condiciones. Tunay Wasi retiene el pago de forma segura y lo libera al productor al confirmar la entrega; cobra solo un porcentaje por operación finalizada.
              </p>
            </div>

            <div className="ed-split-grid">
              <div className="ed-dark-panel">
                <div className="ed-eyebrow" style={{ color: '#e39a7a' }}>Reparto por operación</div>
                <h3 style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, margin: '4px 0 0', color: '#fff', fontWeight: 600 }}>
                  El productor al centro; comisión solo al concretar
                </h3>
                <div className="ed-split-bar">
                  <div className="ed-split-bar-p" title="Para el caficultor" />
                  <div className="ed-split-bar-f" title="Comisión Tunay Wasi" />
                </div>
                <div className="ed-split-legend">
                  {[
                    ['Para el caficultor', 'Valor íntegro del lote + costo de empaque y envío acordado (bolsa, vacío o flete).'],
                    ['Comisión Tunay Wasi', 'Solo un % al confirmar la entrega. Sin cuota por publicar (0% en fase beta).'],
                  ].map(([t, d]) => (
                    <div key={t} className="ed-legend-item">
                      <strong>{t}</strong>
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ed-dark-panel">
                <div className="ed-eyebrow" style={{ color: '#e39a7a' }}>Modalidades del caficultor</div>
                <h3 style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, margin: '4px 0 10px', color: '#fff', fontWeight: 600 }}>
                  Tres formas de publicar en el marketplace
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    ['Lote terminado (Tostado / Molido)', 'Presentaciones de 250 g, 500 g o 1 kg en bolsa con válvula desgasificadora. Listo para despachar.'],
                    ['Tueste bajo pedido', 'Se tuesta tras confirmar tu orden para máxima frescura. Disponible según acuerdo con el caficultor.'],
                    ['Grano verde al vacío (Tostadores)', 'Lotes de 5 kg, 10 kg o sacos de 60 kg empacados al vacío. Humedad, rendimiento y malla verificados.'],
                  ].map(([t, d]) => (
                    <div key={t} className="ed-model-point">
                      <strong>{t}</strong>
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
                <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, color: '#c4b297', marginTop: 12, lineHeight: 1.6 }}>
                  Los precios publicados son finales. Cada productor emite el comprobante correspondiente según su régimen tributario (Factura, Boleta o DNI).
                </p>
              </div>
            </div>

            {/* Producers grid */}
            {(() => {
              // Preferir caficultores de Firestore con foto e historia reales
              const reales = Array.from(caficultores.values()).filter(c => c.foto && c.historia)
              const paraMostrar = reales.length >= 3
                ? reales.slice(0, 3)
                : VITRINA_CAFICULTORES
              return (
                <>
                  <div className="ed-section-row" style={{ marginTop: 20 }}>
                    <div>
                      <div className="ed-eyebrow" style={{ color: '#e39a7a' }}>Caficultores destacados</div>
                      <h2>Quienes cultivan y publican cada lote</h2>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
                      <p style={{ margin: 0 }}>Sin mezclas anónimas: cada lote muestra quién lo produce, en qué región y bajo qué modalidad se entrega.</p>
                      <a href="/para-caficultores" style={{
                        fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 600,
                        color: 'var(--ed-terra)', textDecoration: 'none', letterSpacing: '0.04em',
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        transition: 'gap .2s ease',
                      }}
                        onMouseEnter={e => (e.currentTarget.style.gap = '10px')}
                        onMouseLeave={e => (e.currentTarget.style.gap = '6px')}
                      >
                        Ver todos →
                      </a>
                    </div>
                  </div>
                  <div className="ed-producers-grid">
                    {paraMostrar.map(caf => (
                      <article key={caf.id} className="ed-producer-card">
                        <div className="ed-producer-photo">
                          {caf.foto
                            ? <img src={caf.foto} alt={caf.nombre} loading="lazy" />
                            : <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #1f3028 0%, #2d4a38 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48 }}>☕</div>
                          }
                        </div>
                        <div className="ed-producer-body">
                          <div className="ed-producer-place">
                            {[caf.distrito, caf.region, caf.altitudMsnm ? `${caf.altitudMsnm} msnm` : null].filter(Boolean).join(' · ')}
                          </div>
                          <h3 className="ed-producer-name">{caf.nombre}</h3>
                          {caf.historia && (
                            <p className="ed-producer-quote">"{caf.historia}"</p>
                          )}
                          <div className="ed-producer-meta" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span>
                              {caf.id.startsWith('_vitrina_')
                                ? ((caf as any).detalle ?? 'En plataforma')
                                : (() => {
                                    const n = productos.filter(p => p.caficultorId === caf.id).length
                                    return n > 0 ? `${n} lote${n > 1 ? 's' : ''} publicado${n > 1 ? 's' : ''}` : 'En plataforma'
                                  })()
                              }
                            </span>
                            {caf.scoreConfianza != null && caf.totalCalificaciones != null && caf.totalCalificaciones > 0 && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, color: '#c9a060', fontWeight: 600 }}>
                                ★ {caf.scoreConfianza.toFixed(1)}
                                <span style={{ fontWeight: 400, color: 'var(--tw-text-muted)', fontSize: 10 }}>({caf.totalCalificaciones})</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )
            })()}
          </div>
        </section>

        {/* Toast */}
        <div className={`ed-toast${toastVis ? ' show' : ''}`}>{toast}</div>

      </div>
    </>
  )
}

export default CatalogoPublicoV2
