// Ekranlar uchun ma'lumot hook'lari: yaqin haydovchilar, buyurtmalar, e'lonlar, buyurtma telefonlari.
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapConfig, NearbyConfig, OrdersConfig, RidesConfig, Tables } from '../config.js';
import {
  fetchSupportMessages,
  parseSupportMessage,
  fetchOrderContact,
  isOrderActive,
  parseDriverLocation,
  parseOrder,
  parsePassengerLocation,
  parseRide,
} from '../lib/api.js';
import { distanceKm, distanceMeters, etaMinutes } from '../lib/format.js';
import { supabase } from '../lib/supabase.js';
import { useLocation } from '../state/location.jsx';
import { useSession } from '../state/session.jsx';
import { useLiveRows } from './useLiveRows.js';
import { useNow } from './useNow.js';

const byNewest = (a, b) => b.createdAt - a.createdAt;

/** So'rov markazi: faqat sezilarli siljishda (150 m) yangilanadi — obunani tez-tez qayta ochmaslik uchun. */
function useQueryCenter(position) {
  const [center, setCenter] = useState(position);
  const ref = useRef(position);
  useEffect(() => {
    if (!position) return;
    if (!ref.current || distanceMeters(ref.current, position) > MapConfig.recenterThresholdMeters) {
      ref.current = position;
      setCenter(position);
    }
  }, [position]);
  return center;
}

/** So'rovni markaz atrofidagi (radiusKm) to'rtburchak bilan cheklaydi. */
function withinBox(query, center, radiusKm) {
  const latD = radiusKm / 111.32;
  const lngD = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  return query
    .gte('lat', center.lat - latD)
    .lte('lat', center.lat + latD)
    .gte('lng', center.lng - lngD)
    .lte('lng', center.lng + lngD);
}

/** Yo'lovchi atrofidagi faol haydovchilar (masofa bo'yicha, "arvoh"larsiz). */
export function useNearbyDrivers(radiusKm) {
  const location = useLocation();
  const center = useQueryCenter(location.position);
  const now = useNow(15_000);

  const live = useLiveRows({
    table: Tables.drivers,
    key: center ? `${center.lat.toFixed(4)},${center.lng.toFixed(4)},${radiusKm}` : 'none',
    enabled: !!center,
    load: async () => {
      const { data, error } = await withinBox(
        supabase.from(Tables.drivers).select().eq('is_online', true),
        center,
        radiusKm,
      );
      if (error) throw error;
      return data;
    },
  });

  const from = location.position;
  const drivers = useMemo(() => {
    if (!from || !live.rows) return null;
    const out = [];
    for (const row of live.rows) {
      if (row.is_online !== true || row.blocked === true) continue;
      const d = parseDriverLocation(row);
      if (!d) continue;
      if (d.lastSeen && now - d.lastSeen > NearbyConfig.ghostThresholdMs) continue;
      const km = distanceKm(from, d.position);
      if (km > radiusKm) continue;
      out.push({ driver: d, distanceKm: km, etaMinutes: etaMinutes(km) });
    }
    return out.sort((a, b) => a.distanceKm - b.distanceKm);
  }, [from, live.rows, now, radiusKm]);

  return {
    drivers,
    error: location.position ? live.error : location.error || live.error,
    loading: drivers == null && !location.error && !live.error,
    location,
  };
}

/** Haydovchi uchun radius ichida joylashuvini ko'rsatayotgan yo'lovchilar ("arvoh"larsiz). */
export function useNearbyPassengers(radiusKm) {
  const location = useLocation();
  const center = useQueryCenter(location.position);
  const now = useNow(15_000);
  const live = useLiveRows({
    table: Tables.passengerLocations,
    key: center ? `${center.lat.toFixed(4)},${center.lng.toFixed(4)},${radiusKm}` : 'none',
    enabled: !!center,
    load: async () => {
      const { data, error } = await withinBox(
        supabase.from(Tables.passengerLocations).select(),
        center,
        radiusKm,
      );
      if (error) throw error;
      return data;
    },
  });

  const from = location.position;
  const passengers = useMemo(() => {
    if (!from || !live.rows) return null;
    return live.rows
      .map(parsePassengerLocation)
      .filter((p) => p.updatedAt && now - p.updatedAt <= NearbyConfig.ghostThresholdMs)
      .map((p) => ({ ...p, distanceKm: distanceKm(from, p.position) }))
      .filter((p) => p.distanceKm <= radiusKm);
  }, [from, live.rows, now, radiusKm]);

  return { passengers, error: live.error };
}

/** Haydovchi uchun radius ichidagi ochiq buyurtmalar (olib ketish nuqtasigacha masofa bo'yicha). */
export function useNearbyOrders(radiusKm) {
  const location = useLocation();
  const now = useNow(60_000);
  const live = useLiveRows({
    table: Tables.orders,
    key: 'open',
    load: async () => {
      const since = new Date(Date.now() - OrdersConfig.openMaxAgeMs).toISOString();
      const { data, error } = await supabase
        .from(Tables.orders)
        .select()
        .eq('status', 'open')
        .gte('created_at', since)
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });

  const from = location.position;
  const orders = useMemo(() => {
    if (!from || !live.rows) return null;
    const out = [];
    for (const row of live.rows) {
      const o = parseOrder(row);
      if (!o || o.status !== 'open' || now - o.createdAt > OrdersConfig.openMaxAgeMs) continue;
      const km = distanceKm(from, o.pickup);
      if (km > radiusKm) continue;
      out.push({ order: o, distanceKm: km });
    }
    return out.sort((a, b) => a.distanceKm - b.distanceKm);
  }, [from, live.rows, now, radiusKm]);

  return {
    orders,
    error: location.position ? live.error : location.error || live.error,
    loading: orders == null && !location.error && !live.error,
  };
}

function useOrdersBy(column) {
  const { uid } = useSession();
  const live = useLiveRows({
    table: Tables.orders,
    key: `${column}-${uid}`,
    filter: uid ? `${column}=eq.${uid}` : undefined,
    enabled: !!uid,
    load: async () => {
      const { data, error } = await supabase.from(Tables.orders).select().eq(column, uid);
      if (error) throw error;
      return data;
    },
  });
  const orders = useMemo(
    () => (live.rows ? live.rows.map(parseOrder).filter(Boolean).sort(byNewest) : null),
    [live.rows],
  );
  return { orders, error: live.error, loading: live.loading };
}

/** Yo'lovchining o'z buyurtmalari (yangisi birinchi). */
export const usePassengerOrders = () => useOrdersBy('passenger_id');

/** Haydovchi qabul qilgan buyurtmalardan hali faollari. */
export function useDriverActiveOrders() {
  const { orders } = useOrdersBy('driver_id');
  const now = useNow(60_000);
  return useMemo(
    () => (orders || []).filter((o) => o.status === 'accepted' && isOrderActive(o, now)),
    [orders, now],
  );
}

const visibleRide = (r, now) =>
  r.status === 'active' && r.departAt.getTime() + RidesConfig.visibleAfterDepartureMs > now;

/** Yo'lovchilar ko'radigan faol e'lonlar, eng yaqin jo'nashi birinchi. */
export function useUpcomingRides() {
  const now = useNow(60_000);
  const live = useLiveRows({
    table: Tables.rides,
    key: 'upcoming',
    load: async () => {
      const since = new Date(Date.now() - RidesConfig.visibleAfterDepartureMs).toISOString();
      const { data, error } = await supabase.from(Tables.rides).select().gte('depart_at', since);
      if (error) throw error;
      return data;
    },
  });
  const rides = useMemo(
    () =>
      live.rows
        ? live.rows
            .map(parseRide)
            .filter((r) => r && visibleRide(r, now))
            .sort((a, b) => a.departAt - b.departAt)
        : null,
    [live.rows, now],
  );
  return { rides, error: live.error, loading: live.loading };
}

/** Haydovchining hali o'tmagan faol e'lonlari. */
export function useMyRides() {
  const { uid } = useSession();
  const now = useNow(60_000);
  const live = useLiveRows({
    table: Tables.rides,
    key: `mine-${uid}`,
    filter: uid ? `driver_id=eq.${uid}` : undefined,
    enabled: !!uid,
    load: async () => {
      const { data, error } = await supabase.from(Tables.rides).select().eq('driver_id', uid);
      if (error) throw error;
      return data;
    },
  });
  return useMemo(
    () =>
      (live.rows || [])
        .map(parseRide)
        .filter((r) => r && visibleRide(r, now))
        .sort((a, b) => a.departAt - b.departAt),
    [live.rows, now],
  );
}

/** Buyurtmadagi telefonlar. Haydovchi qabul qilgach (acceptedAt o'zgarsa) qayta o'qiladi. */
export function useOrderContact(orderId, acceptedAt) {
  const [contact, setContact] = useState(null);
  const stamp = acceptedAt ? acceptedAt.getTime() : 0;
  useEffect(() => {
    let alive = true;
    fetchOrderContact(orderId)
      .then((c) => alive && setContact(c))
      .catch((e) => console.warn("order_contacts o'qilmadi:", e));
    return () => {
      alive = false;
    };
  }, [orderId, stamp]);
  return contact;
}

/** Joriy foydalanuvchining admin bilan yozishmasi (eskidan yangiga) va o'qilmagan javoblar soni. */
export function useSupportMessages() {
  const { uid } = useSession();
  const live = useLiveRows({
    table: Tables.supportMessages,
    key: `support-${uid}`,
    filter: uid ? `user_id=eq.${uid}` : undefined,
    enabled: !!uid,
    load: () => fetchSupportMessages(uid),
  });
  const messages = useMemo(
    () => (live.rows ? live.rows.map(parseSupportMessage).sort((a, b) => a.createdAt - b.createdAt) : null),
    [live.rows],
  );
  const unread = messages ? messages.filter((m) => m.fromAdmin && !m.readAt).length : 0;
  return { messages, unread, error: live.error, loading: live.loading, reload: live.reload };
}
