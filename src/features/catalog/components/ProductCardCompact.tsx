/**
 * ProductCardCompact — small marketplace card matching simulador-home design
 * Shows: SCA badge, process badge, coffee icon/photo, name, producer, price/kg, +/− buttons
 */
import { useState } from 'react';
import type { Producto } from '@/shared/types/catalog';
import { Money } from '@/shared/money';
import { useCartActions } from '@/features/cart/useCart';
import { useCartStore } from '@/features/cart/cartStore';

const PROCESS_COLORS: Record<string, string> = {
  Lavado: '#4a90c4',
  Natural: '#c96e4b',
  Honey:   '#f39c12',
};

export default function ProductCardCompact({ p }: { p: Producto }) {
  const [hover, setHover] = useState(false);
  const { add, open: openCart, setQty, remove } = useCartActions();

  const [wLabel, unitCents] = p.weights[0] ?? ['250g', 0];
  const itemId = `${p.code}-${wLabel}-Grano`;

  // selector estable por itemId — se re-renderiza solo cuando cambia qty de este item
  const cartQty = useCartStore(s => s.items.find(i => i.id === itemId)?.qty ?? 0);

  const pricePerKg = wLabel === '1kg' ? unitCents
                   : wLabel === '250g' ? unitCents * 4
                   : wLabel === '3kg'  ? Math.round(unitCents / 3)
                   : unitCents;

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (cartQty === 0) {
      add({
        id: itemId,
        sku: p.code,
        productoId: p.id,
        name: p.name,
        weight: wLabel as '250g' | '1kg' | '3kg',
        grind: 'Grano',
        unitCents,
        qty: 1,
        maxQty: 10,
        caficultor: p.producer,
        finca: p.farm,
        producerPct: p.producerPct,
        badge: 'Selección',
      });
      openCart();
    } else {
      setQty(itemId, cartQty + 1);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (cartQty <= 1) {
      remove(itemId);
    } else {
      setQty(itemId, cartQty - 1);
    }
  };

  const processColor = PROCESS_COLORS[p.tag] ?? 'var(--tw-terra)';
  const inCart = cartQty > 0;

  return (
    <>
      <style>{`
        .sc-card { background: var(--tw-card); border: 1px solid var(--tw-border); border-radius: 10px; overflow: hidden; cursor: pointer; transition: all .15s ease; position: relative; }
        .sc-card:hover { border-color: var(--tw-terra); transform: translateY(-1px); box-shadow: 0 4px 14px rgba(201,110,75,.15); }
        .sc-add { width: 26px; height: 26px; border-radius: 7px; background: var(--tw-terra); color: #fff; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; transition: background .15s ease; flex-shrink: 0; }
        .sc-add:hover { background: var(--tw-terra-h); }
        .sc-rem { width: 26px; height: 26px; border-radius: 7px; background: var(--tw-card); color: var(--tw-terra); border: 1.5px solid var(--tw-terra); cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; transition: background .15s ease; flex-shrink: 0; }
        .sc-rem:hover { background: rgba(201,110,75,.1); }
        .sc-progress { position: absolute; bottom: 0; left: 0; height: 3px; background: var(--tw-terra); border-radius: 0 2px 0 0; transition: width .3s ease; }
      `}</style>
      <article
        className="sc-card"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{ opacity: hover ? 1 : undefined, border: inCart ? '1px solid var(--tw-terra)' : undefined }}
      >
        {/* Photo area */}
        <div style={{
          height: 80,
          background: 'linear-gradient(135deg, #2a1810, #1a0f08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 28, position: 'relative',
          overflow: 'hidden',
        }}>
          {p.photo
            ? <img src={p.photo} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />
            : <span>☕</span>
          }
          {/* INV-04/CAL-02: SCA score never shown in catalog cards — removed */}
          {/* Process badge — top right */}
          <div style={{
            position: 'absolute', top: 6, right: 6,
            background: processColor,
            borderRadius: 20, padding: '2px 7px',
            fontSize: 8, fontWeight: 700, color: '#fff',
            fontFamily: 'var(--tw-font-body)',
            letterSpacing: '0.06em',
          }}>
            {p.tag}
          </div>
          {/* Barra de progreso cuando hay items en carrito */}
          {inCart && (
            <div
              className="sc-progress"
              style={{ width: `${Math.min(100, cartQty * 20)}%` }}
            />
          )}
        </div>

        {/* Info */}
        <div style={{ padding: '8px 10px' }}>
          <div style={{
            fontFamily: 'var(--tw-font-body)',
            fontSize: 11, fontWeight: 700,
            color: 'var(--tw-text)', lineHeight: 1.2,
            marginBottom: 2,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{p.name}</div>
          <div style={{
            fontFamily: 'var(--tw-font-body)',
            fontSize: 9, color: 'var(--tw-terra)',
            fontWeight: 600, marginBottom: 2,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{p.producer} · {p.region.split(' · ').pop()}</div>
          <div style={{
            fontFamily: 'var(--tw-font-body)',
            fontSize: 9, color: 'var(--tw-text-faint)',
            marginBottom: 6,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>{p.notes.slice(0, 2).join(' · ')}</div>

          {/* Footer: price + −/qty/+ buttons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{
                fontFamily: 'var(--tw-font-body)',
                fontSize: 13, fontWeight: 700,
                color: 'var(--tw-text)', lineHeight: 1,
              }}>{Money.formatPEN(pricePerKg)}</div>
              <div style={{
                fontFamily: 'var(--tw-font-data)',
                fontSize: 8, color: 'var(--tw-text-faint)',
              }}>/kg</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              {inCart && (
                <>
                  <button className="sc-rem" onClick={handleRemove} title="Quitar uno">−</button>
                  <span style={{ fontFamily: 'var(--tw-font-body)', fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', minWidth: 16, textAlign: 'center' }}>{cartQty}</span>
                </>
              )}
              <button className="sc-add" onClick={handleAdd} title={`Agregar ${p.name}`}>+</button>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
