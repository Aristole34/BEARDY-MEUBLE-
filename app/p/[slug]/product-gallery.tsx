"use client";
import { useCallback, useRef, useState } from 'react';

export default function ProductGallery({ images, productName }: { images: string[]; productName: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  const touchX = useRef<number | null>(null);
  const usable = images.filter((src) => src && !failed.includes(src));
  const count = usable.length;
  const current = count ? Math.min(active, count - 1) : 0;

  const go = useCallback((dir: number) => {
    setActive((a) => (count ? (Math.min(a, count - 1) + dir + count) % count : 0));
  }, [count]);

  if (!count) {
    return (
      <div className="bw-detail-gallery">
        <div className="bw-detail-main bw-no-product-image" role="img" aria-label="Photo du produit non disponible">
          Photo bientôt disponible
        </div>
      </div>
    );
  }

  return (
    <div className="bw-detail-gallery">
      <div
        className="bw-detail-main bw-gallery-main"
        tabIndex={count > 1 ? 0 : undefined}
        role={count > 1 ? 'group' : undefined}
        aria-label={count > 1 ? 'Photos du produit — utilisez les flèches pour naviguer' : undefined}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
        }}
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        }}
      >
        <img
          key={usable[current]}
          src={usable[current]}
          alt={productName + ' — photo ' + (current + 1)}
          draggable={false}
          onError={() => setFailed((old) => [...old, usable[current]])}
        />
        {count > 1 && (
          <>
            <button type="button" className="bw-gallery-arrow bw-gallery-prev" onClick={() => go(-1)} aria-label="Photo précédente">‹</button>
            <button type="button" className="bw-gallery-arrow bw-gallery-next" onClick={() => go(1)} aria-label="Photo suivante">›</button>
            <span className="bw-gallery-count">{current + 1} / {count}</span>
          </>
        )}
      </div>
      {count > 1 && usable.map((src, i) => (
        <button
          type="button"
          key={src + i}
          className={'bw-detail-thumb bw-gallery-thumb' + (i === current ? ' active' : '')}
          onClick={() => setActive(i)}
          aria-label={'Voir photo ' + (i + 1)}
          aria-current={i === current}
        >
          <img src={src} alt="" loading="lazy" draggable={false} onError={() => setFailed((old) => [...old, src])} />
        </button>
      ))}
    </div>
  );
}
