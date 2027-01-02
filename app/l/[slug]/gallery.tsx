'use client';
import { useCallback, useRef, useState } from 'react';

export default function LandingGallery({ images, productName }: { images: string[]; productName: string }) {
  const [active, setActive] = useState(0);
  const touchX = useRef<number | null>(null);
  const count = images.length;
  const current = count ? Math.min(active, count - 1) : 0;
  const go = useCallback((dir: number) => {
    setActive((a) => (count ? (Math.min(a, count - 1) + dir + count) % count : 0));
  }, [count]);

  if (!count) return <div className="dz-lp-gallery dz-lp-gallery-empty"><span>BEARDY MEUBLE</span></div>;

  return (
    <div className="dz-lp-gallery">
      <div
        className="dz-lp-gallery-main"
        key={images[current]}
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
        <img src={images[current]} alt={productName + ' — photo ' + (current + 1)} draggable={false} />
        {count > 1 && (
          <>
            <button type="button" className="bw-gallery-arrow bw-gallery-prev" onClick={() => go(-1)} aria-label="Photo précédente">‹</button>
            <button type="button" className="bw-gallery-arrow bw-gallery-next" onClick={() => go(1)} aria-label="Photo suivante">›</button>
            <span className="dz-lp-gallery-count">{current + 1} / {count}</span>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="dz-lp-thumbs">
          {images.map((src, i) => (
            <button type="button" key={src + i} className={current === i ? 'active' : ''} onClick={() => setActive(i)} aria-label={'Voir photo ' + (i + 1)} aria-current={current === i}>
              <img src={src} alt="" draggable={false} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
