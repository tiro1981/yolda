// Joriy joylashuv: brauzer geolokatsiyasi (birinchi foydalanilganda so'raladi) va xato holatlari.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { S } from '../strings.js';

const LocationContext = createContext(null);

/** Brauzer xatosini ilova xatosiga o'giradi. */
export function locationFailure(err) {
  if (!window.isSecureContext) return { kind: 'insecure', message: S.locationInsecure, canRetry: false };
  if (!('geolocation' in navigator)) {
    return { kind: 'unsupported', message: S.locationUnsupported, canRetry: false };
  }
  if (err?.code === 1) return { kind: 'denied', message: S.locationDenied, canRetry: true };
  return { kind: 'unavailable', message: S.locationUnavailable, canRetry: true };
}

const toPoint = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude });

const GEO_OPTIONS = { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 };
// Kompyuterlarda GPS yo'q: Wi-Fi/IP orqali tezroq va ishonchliroq.
const LOW_OPTIONS = { enableHighAccuracy: false, maximumAge: 60_000, timeout: 20_000 };

/** Bir martalik joylashuv (Promise). */
export function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      reject(locationFailure(null));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(toPoint(p)),
      (e) => {
        if (e.code === 1) {
          reject(locationFailure(e));
          return;
        }
        // Aniq (GPS) joylashuv topilmasa — oddiy aniqlik (Wi-Fi/IP) bilan qayta urinish.
        navigator.geolocation.getCurrentPosition(
          (p) => resolve(toPoint(p)),
          (e2) => reject(locationFailure(e2)),
          LOW_OPTIONS,
        );
      },
      GEO_OPTIONS,
    );
  });
}

/** Joylashuv oqimi; qaytgan funksiya to'xtatadi. */
export function watchPosition(onPosition, onError) {
  if (!('geolocation' in navigator)) {
    onError?.(locationFailure(null));
    return () => {};
  }
  let gotFix = false;
  let lowId = null;
  const ok = (p) => {
    gotFix = true;
    onPosition(toPoint(p));
  };
  const id = navigator.geolocation.watchPosition(
    ok,
    (e) => {
      if (e.code === 1) {
        onError?.(locationFailure(e));
        return;
      }
      // Aniq joylashuv kelmayapti — oddiy aniqlikdagi oqimni ham yoqamiz.
      if (lowId == null) {
        lowId = navigator.geolocation.watchPosition(
          ok,
          (e2) => !gotFix && onError?.(locationFailure(e2)),
          LOW_OPTIONS,
        );
      }
    },
    GEO_OPTIONS,
  );
  return () => {
    navigator.geolocation.clearWatch(id);
    if (lowId != null) navigator.geolocation.clearWatch(lowId);
  };
}

export function LocationProvider({ children }) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState(null);
  const stopRef = useRef(null);

  const start = useCallback(() => {
    if (stopRef.current) return;
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      setError(locationFailure(null));
      return;
    }
    stopRef.current = watchPosition(
      (p) => {
        setPosition(p);
        setError(null);
      },
      (f) => setError(f),
    );
  }, []);

  const retry = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setError(null);
    start();
  }, [start]);

  // Tozalashda belgini ham o'chiramiz: aks holda (StrictMode qayta ulashida) kuzatuv qayta boshlanmaydi.
  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [],
  );

  const value = useMemo(() => ({ position, error, start, retry }), [position, error, start, retry]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

/** Komponent ulanganda joylashuvni kuzatishni boshlaydi. */
export function useLocation() {
  const ctx = useContext(LocationContext);
  const { start } = ctx;
  useEffect(() => {
    start();
  }, [start]);
  return ctx;
}
