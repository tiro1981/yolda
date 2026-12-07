// Haydovchining "faol" rejimi: joylashuv → is_online=true → joylashuv oqimi (throttle) + heartbeat.
// Sahifa ochiq ekan, joylashuv yuborilib turadi; yopilsa yo'lovchilar 2 daqiqadan so'ng ko'rmay qoladi.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LocationConfig } from '../config.js';
import { setDriverOnline, updateDriverLocation } from '../lib/api.js';
import { currentPosition, watchPosition } from './location.jsx';

const PresenceContext = createContext(null);

const OFFLINE = { status: 'offline', onlineSince: null, lastSentAt: null, position: null, error: null };

export function PresenceProvider({ children }) {
  const [state, setState] = useState(OFFLINE);
  const stateRef = useRef(state);
  stateRef.current = state;
  const uidRef = useRef(null);
  const timers = useRef({ stopWatch: null, heartbeat: null, trailing: null, lastWriteAt: 0 });

  const stopTracking = useCallback(() => {
    const t = timers.current;
    t.stopWatch?.();
    clearInterval(t.heartbeat);
    clearTimeout(t.trailing);
    t.stopWatch = t.heartbeat = t.trailing = null;
  }, []);

  const write = useCallback(async () => {
    const t = timers.current;
    clearTimeout(t.trailing);
    t.trailing = null;
    const { position, status } = stateRef.current;
    const uid = uidRef.current;
    if (!uid || !position || status !== 'online') return;
    const now = Date.now();
    t.lastWriteAt = now;
    try {
      await updateDriverLocation(uid, position);
      setState((s) => (s.status === 'online' ? { ...s, lastSentAt: now } : s));
    } catch (e) {
      console.warn('Joylashuv yozilmadi:', e);
    }
  }, []);

  const onPosition = useCallback(
    (position) => {
      stateRef.current = { ...stateRef.current, position };
      setState((s) => ({ ...s, position }));
      const t = timers.current;
      const since = Date.now() - t.lastWriteAt;
      if (since >= LocationConfig.minWriteIntervalMs) write();
      else if (!t.trailing) t.trailing = setTimeout(write, LocationConfig.minWriteIntervalMs - since);
    },
    [write],
  );

  const goOnline = useCallback(
    async (uid) => {
      if (stateRef.current.status !== 'offline' || !uid) return;
      uidRef.current = uid;
      setState({ ...OFFLINE, status: 'starting' });
      try {
        const first = await currentPosition();
        // Avval joylashuv, keyin is_online — yo'lovchi markersiz haydovchini ko'rmasligi uchun.
        await updateDriverLocation(uid, first);
        await setDriverOnline(uid, true);
        const now = Date.now();
        timers.current.lastWriteAt = now;
        const next = { status: 'online', onlineSince: now, lastSentAt: now, position: first, error: null };
        stateRef.current = next;
        setState(next);
        timers.current.stopWatch = watchPosition(onPosition, (f) =>
          console.warn('Joylashuv oqimi xatosi:', f.message),
        );
        timers.current.heartbeat = setInterval(write, LocationConfig.heartbeatMs);
      } catch (e) {
        console.warn('Faol rejim yoqilmadi:', e);
        setState({ ...OFFLINE, error: e?.message ? e : { message: null, canRetry: true } });
      }
    },
    [onPosition, write],
  );

  const goOffline = useCallback(async () => {
    if (stateRef.current.status !== 'online') return;
    stopTracking();
    setState({ ...OFFLINE, status: 'stopping' });
    try {
      if (uidRef.current) await setDriverOnline(uidRef.current, false);
    } catch (e) {
      console.warn('Nofaol holat yozilmadi:', e);
    }
    setState(OFFLINE);
  }, [stopTracking]);

  useEffect(() => stopTracking, [stopTracking]);

  const value = useMemo(
    () => ({
      ...state,
      isOnline: state.status === 'online',
      isBusy: state.status === 'starting' || state.status === 'stopping',
      goOnline,
      goOffline,
    }),
    [state, goOnline, goOffline],
  );
  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
}

export const usePresence = () => useContext(PresenceContext);
