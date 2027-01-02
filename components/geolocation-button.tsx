'use client';

import { useState } from 'react';
import type { GeoLocation } from '@/lib/order-client';

type State = 'idle' | 'loading' | 'ok' | 'denied' | 'unavailable';

/**
 * Optional geolocation for order forms. Never blocks the order:
 * denial / timeout / unsupported browser just shows a French note.
 */
export default function GeolocationButton({ onLocation }: { onLocation: (loc: GeoLocation | null) => void }) {
  const [state, setState] = useState<State>('idle');

  function locate() {
    if (!('geolocation' in navigator)) { setState('unavailable'); return; }
    setState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null,
        });
        setState('ok');
      },
      (err) => { onLocation(null); setState(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable'); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function clear() { onLocation(null); setState('idle'); }

  return (
    <div className="geo-box">
      {state === 'ok' ? (
        <>
          <p className="geo-ok" role="status">✅ Position ajoutée à votre commande. Notre livreur pourra vous retrouver plus facilement.</p>
          <button type="button" className="btn light geo-btn" onClick={clear}>Retirer ma position</button>
        </>
      ) : (
        <>
          <button type="button" className="btn light geo-btn" onClick={locate} disabled={state === 'loading'}>
            {state === 'loading' ? '📍 Localisation en cours…' : '📍 Partager ma position'}
          </button>
          <p className="muted">Facultatif — aide le livreur à trouver votre adresse. Vous pouvez commander sans.</p>
          {state === 'denied' && <p className="form-error" role="status">Position refusée. Ce n’est pas grave : écrivez votre adresse ci-dessus, la commande reste possible.</p>}
          {state === 'unavailable' && <p className="form-error" role="status">Position indisponible sur cet appareil. Écrivez votre adresse ci-dessus, la commande reste possible.</p>}
        </>
      )}
    </div>
  );
}
