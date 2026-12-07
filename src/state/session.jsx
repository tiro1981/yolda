// Sessiya holati: rol (localStorage), Supabase foydalanuvchisi (anonim) va haydovchi profili.
// Router aynan session.status ga qarab qaysi ekranni ko'rsatishni hal qiladi:
//   loading | failure | needsRole | needsDriverProfile | driver | passenger
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SPLASH_MIN_MS, StorageKeys, Tables } from '../config.js';
import { parseDriver, upsertProfile } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { useLiveRows } from '../hooks/useLiveRows.js';
import { S } from '../strings.js';

const SessionContext = createContext(null);

const readStorage = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeStorage = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* maxfiy rejim — e'tiborsiz */
  }
};

function authErrorMessage(error) {
  const code = error?.code || '';
  if (['anonymous_provider_disabled', 'signup_disabled'].includes(code)) return S.errSignInDisabled;
  if (error?.name === 'AuthRetryableFetchError' || error instanceof TypeError) return S.errNetwork;
  return S.genericError;
}

export function SessionProvider({ children }) {
  const [splashDone, setSplashDone] = useState(false);
  const [role, setRole] = useState(() => {
    const r = readStorage(StorageKeys.selectedRole);
    return r === 'driver' || r === 'passenger' ? r : null;
  });
  // undefined — hali aniqlanmagan; null — kirmagan.
  const [user, setUser] = useState(undefined);
  const [authError, setAuthError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [contactPhone, setContactPhone] = useState(() => readStorage(StorageKeys.contactPhone));

  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), SPLASH_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setAuthError(error);
        setUser(data.session?.user ?? null);
      })
      .catch((e) => alive && setAuthError(e));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const uid = user?.id ?? null;
  const isDriverRole = role === 'driver' && !!uid;

  // Haydovchi profili real vaqtda (narx, yo'nalish, faol holati o'zgarsa darhol ko'rinadi).
  const driverRows = useLiveRows({
    table: Tables.drivers,
    key: `me-${uid}`,
    filter: uid ? `id=eq.${uid}` : undefined,
    enabled: isDriverRole,
    load: async () => {
      const { data, error } = await supabase.from(Tables.drivers).select().eq('id', uid);
      if (error) throw error;
      return data;
    },
  });
  const driverRow = driverRows.rows?.find((r) => r.id === uid);
  const profile = useMemo(() => (driverRow ? parseDriver(driverRow) : null), [driverRow]);

  let status;
  if (!splashDone) status = 'loading';
  else if (!role) status = 'needsRole';
  else if (authError) status = 'failure';
  else if (user === undefined) status = 'loading';
  else if (!user) status = 'needsRole';
  else if (role === 'passenger') status = 'passenger';
  else if (driverRows.error) status = 'failure';
  else if (driverRows.rows == null) status = 'loading';
  else status = profile ? 'driver' : 'needsDriverProfile';

  /** Rol tanlash bilan Supabase'ga anonim kiradi (hisob bo'lsa — o'shani ishlatadi). */
  const enterWithRole = useCallback(async (nextRole) => {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      let current = data.session?.user ?? null;
      if (!current) {
        const res = await supabase.auth.signInAnonymously();
        if (res.error) throw res.error;
        current = res.data.user;
      }
      writeStorage(StorageKeys.selectedRole, nextRole);
      setAuthError(null);
      setUser(current);
      setRole(nextRole);
      upsertProfile({ id: current.id, role: nextRole }).catch((e) =>
        console.warn('profiles yozilmadi:', e),
      );
      return null;
    } catch (e) {
      console.warn('Kirish xatosi:', e);
      return authErrorMessage(e);
    } finally {
      setBusy(false);
    }
  }, []);

  /** Anonim kirishda faqat rol tozalanadi: hisobdan chiqilsa uni qayta tiklab bo'lmaydi. */
  const signOut = useCallback(() => {
    writeStorage(StorageKeys.selectedRole, null);
    setRole(null);
  }, []);

  /** Bog'lanish telefoni (+998...): qurilmada va profiles.phone da saqlanadi. */
  const saveContactPhone = useCallback(
    async (e164) => {
      if (e164 === contactPhone) return;
      writeStorage(StorageKeys.contactPhone, e164);
      setContactPhone(e164);
      if (!uid) return;
      try {
        await upsertProfile({ id: uid, phone: e164 });
      } catch (e) {
        console.warn('profiles.phone yozilmadi:', e);
      }
    },
    [contactPhone, uid],
  );

  const reloadDriver = driverRows.reload;
  const retry = useCallback(() => {
    setAuthError(null);
    reloadDriver();
  }, [reloadDriver]);

  const value = useMemo(
    () => ({
      status,
      role,
      user,
      uid,
      profile,
      busy,
      contactPhone,
      enterWithRole,
      signOut,
      saveContactPhone,
      retry,
    }),
    [status, role, user, uid, profile, busy, contactPhone, enterWithRole, signOut, saveContactPhone, retry],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
