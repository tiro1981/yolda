// Taksometr holati. Provayder ildizda turadi: boshqa bo'limga o'tilsa ham safar hisoblanaveradi,
// sahifa yangilansa — localStorage'dan davom etadi.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { MeterConfig, StorageKeys } from '../config.js';
import { addFix, isAccurate, newTrip } from '../lib/meter.js';
import { locationFailure } from './location.jsx';
import { useSession } from './session.jsx';

const MeterContext = createContext(null);

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* maxfiy rejim — e'tiborsiz */
  }
};

/** Safar paytida ekran o'chmasin: ekran o'chsa brauzer GPS'ni to'xtatadi. */
function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null;
    let alive = true;
    const acquire = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (alive) lock = next;
        else next.release();
      } catch {
        /* batareya tejash rejimi — e'tiborsiz */
      }
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', acquire);
      lock?.release();
    };
  }, [active]);
}

export function MeterProvider({ children }) {
  const { role } = useSession();
  const [rate, setRate] = useState(() => read(StorageKeys.ratePerKm));
  const [trip, setTrip] = useState(() => read(StorageKeys.meterTrip));
  // searching — birinchi nuqta kutilmoqda; weak — aniqlik past, masofa qo'shilmayapti; ok.
  const [signal, setSignal] = useState('searching');
  const [error, setError] = useState(null);
  const running = !!trip && !trip.endedAt;
  const tracking = running && role === 'driver';

  useEffect(() => write(StorageKeys.ratePerKm, rate), [rate]);
  useEffect(() => write(StorageKeys.meterTrip, trip), [trip]);
  useWakeLock(tracking);

  useEffect(() => {
    if (!tracking) return undefined;
    setSignal('searching');
    setError(null);
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      setError(locationFailure(null));
      return undefined;
    }
    const id = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        const fix = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, at: timestamp };
        setError(null);
        setSignal(isAccurate(fix) ? 'ok' : 'weak');
        setTrip((t) => (t && !t.endedAt ? addFix(t, fix) : t));
      },
      (e) => setError(locationFailure(e)),
      MeterConfig.geoOptions,
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [tracking]);

  const start = useCallback(() => setTrip(newTrip(rate)), [rate]);
  const finish = useCallback(() => setTrip((t) => t && { ...t, endedAt: Date.now() }), []);
  const reset = useCallback(() => setTrip(null), []);

  const value = useMemo(
    () => ({ rate, setRate, trip, running, signal, error, start, finish, reset }),
    [rate, trip, running, signal, error, start, finish, reset],
  );
  return <MeterContext.Provider value={value}>{children}</MeterContext.Provider>;
}

export const useMeter = () => useContext(MeterContext);
