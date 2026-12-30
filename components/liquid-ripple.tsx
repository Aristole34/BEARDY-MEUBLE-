'use client';

import { useEffect } from 'react';

export function LiquidRipple() {
  useEffect(() => {
    let sequence = 0;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const ripple = document.createElement('span');
      const id = ++sequence;
      ripple.className = 'mp-liquid-ripple';
      ripple.dataset.rippleId = String(id);
      ripple.style.left = `${event.clientX}px`;
      ripple.style.top = `${event.clientY}px`;
      document.body.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 1050);
    };
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return null;
}
