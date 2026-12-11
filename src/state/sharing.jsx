// Yo'lovchi joylashuvini haydovchilarga ko'rsatish (faqat o'zi yoqsa): joylashuv oqimi (throttle) + heartbeat.
// O'chirilganda qator bazadan o'chadi; sahifa yopilsa 2 daqiqadan so'ng ko'rinmay qoladi.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LocationConfig, StorageKeys } from '../config.js';
import { deletePassengerLocation, savePassengerLocation } from '../lib/api.js';
import { S } from '../strings.js';
import { watchPosition } from './location.jsx';
import { useSession } from './session.jsx';
import { useToast } from './toast.jsx';

const SharingContext = createContext(null);

// sessionStorage: sahifa yangilansa davom etadi, yangi ochilganda esa o'chiq bo'ladi.
const readFlag = () => {
  try {
    return sessionStorage.getItem(StorageKeys.shareLocation) === '1';
  } catch {
    return false;
  }
};
const writeFlag = (on) => {
  try {
    if (on) sessionStorage.setItem(StorageKeys.shareLocation, '1');
    else sessionStorage.removeItem(StorageKeys.shareLocation);
  } catch {
    /* maxfiy rejim — e'tiborsiz */
  }
};

export function SharingProvider({ children }) {
  const { role, uid } = useSession();
  const toast = useToast();
  const [wanted, setWanted] = useState(readFlag);
  const [live, setLive] = useState(false); // birinchi joylashuv bazaga yozildi
  const active = wanted && role === 'passenger' && !!uid;

  useEffect(() => writeFlag(wanted), [wanted]);

  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    let position = null;
    let saved = false;
    let lastWriteAt = 0;
    let trailing = null;
    let inFlight = null;

    const fail = (message) => {
      if (!alive) return;
      toast(message);
      setWanted(false);
    };

    const send = () => {
      clearTimeout(trailing);
      trailing = null;
      if (!alive || !position || inFlight) return;
      lastWriteAt = Date.now();
      inFlight = savePassengerLocation(uid, position)
        .then(() => {
          if (!alive) return;
          if (!saved) toast(S.shareStarted);
          saved = true;
          setLive(true);
        })
        .catch((e) => {
          console.warn("Yo'lovchi joylashuvi yozilmadi:", e);
          if (!saved) fail(S.shareError); // keyingi uzilishlarda heartbeat o'zi qayta urinadi
        })
        .finally(() => {
          inFlight = null;
        });
    };

    const stopWatch = watchPosition(
      (p) => {
        position = p;
        const since = Date.now() - lastWriteAt;
        if (since >= LocationConfig.minWriteIntervalMs) send();
        else if (!trailing) trailing = setTimeout(send, LocationConfig.minWriteIntervalMs - since);
      },
      (f) => fail(f.message),
    );
    const heartbeat = setInterval(send, LocationConfig.heartbeatMs);

    return () => {
      alive = false;
      stopWatch();
      clearInterval(heartbeat);
      clearTimeout(trailing);
      setLive(false);
      // Yo'ldagi yozuv tugagach o'chiramiz, aks holda u o'chirilgan qatorni qayta yaratib qo'yadi.
      Promise.resolve(inFlight)
        .then(() => deletePassengerLocation(uid))
        .catch((e) => console.warn("Yo'lovchi joylashuvi o'chirilmadi:", e));
    };
  }, [active, uid, toast]);

  const toggle = useCallback(() => setWanted((v) => !v), []);
  const value = useMemo(() => ({ wanted, live, toggle }), [wanted, live, toggle]);
  return <SharingContext.Provider value={value}>{children}</SharingContext.Provider>;
}

export const useSharing = () => useContext(SharingContext);
