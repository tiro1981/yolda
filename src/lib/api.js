// Ma'lumotlar qatlami: Supabase jadvallari va funksiyalari (taxi/supabase/schema.sql) ↔ ilova obyektlari.
import { OrdersConfig, Tables } from '../config.js';
import { S } from '../strings.js';
import { supabase } from './supabase.js';

const date = (raw) => (typeof raw === 'string' ? new Date(raw) : null);

// ================================================================ drivers
/** route jsonb → obyekt. Erkin yo'nalish: { free: true }. */
export function parseRoute(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.free === true) return { free: true, label: S.routeFree };
  try {
    const pt = (p) => ({ lat: Number(p.lat), lng: Number(p.lng) });
    const route = {
      free: false,
      from: pt(raw.from),
      to: pt(raw.to),
      fromLabel: raw.fromLabel || '',
      toLabel: raw.toLabel || '',
      path: (raw.path || []).map(pt),
      distanceMeters: Number(raw.distanceMeters) || 0,
      durationSeconds: Number(raw.durationSeconds) || 0,
    };
    route.label = `${route.fromLabel} → ${route.toLabel}`;
    return route;
  } catch {
    return null;
  }
}

export function routeToJson(route) {
  if (!route) return null;
  if (route.free) return { free: true };
  return {
    from: route.from,
    to: route.to,
    fromLabel: route.fromLabel,
    toLabel: route.toLabel,
    path: route.path,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
  };
}

export function parseDriver(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '',
    carModel: row.car_model || '',
    carColor: row.car_color || '',
    plateNumber: row.plate_number || '',
    isOnline: row.is_online === true,
    blocked: row.blocked === true,
    route: parseRoute(row.route),
    price: row.price == null ? null : Number(row.price),
  };
}

/** Yo'lovchiga ko'rinadigan faol haydovchi. Joylashuvi yo'q qator — null. */
export function parseDriverLocation(row) {
  if (row.lat == null || row.lng == null) return null;
  const route = parseRoute(row.route);
  return {
    uid: row.id,
    name: row.name || '',
    carModel: row.car_model || '',
    carColor: row.car_color || '',
    plateNumber: row.plate_number || '',
    position: { lat: Number(row.lat), lng: Number(row.lng) },
    lastSeen: date(row.last_seen),
    routeLabel: route?.label ?? null,
    price: row.price == null ? null : Number(row.price),
  };
}

const updateDriver = async (uid, values) => {
  const { error } = await supabase.from(Tables.drivers).update(values).eq('id', uid);
  if (error) throw error;
};

export async function fetchDriver(uid) {
  const { data, error } = await supabase.from(Tables.drivers).select().eq('id', uid).maybeSingle();
  if (error) throw error;
  return parseDriver(data);
}

export async function createDriverProfile(uid, p) {
  const { error } = await supabase.from(Tables.drivers).upsert({
    id: uid,
    name: p.name,
    car_model: p.carModel,
    car_color: p.carColor,
    plate_number: p.plateNumber,
    is_online: false,
  });
  if (error) throw error;
  await supabase.from(Tables.profiles).upsert({ id: uid, name: p.name });
}

export const setDriverOnline = (uid, online) => updateDriver(uid, { is_online: online });
export const updateDriverLocation = (uid, pos) => updateDriver(uid, { lat: pos.lat, lng: pos.lng });
export const setDriverRoute = (uid, route) => updateDriver(uid, { route: routeToJson(route) });
export const setDriverPrice = (uid, price) => updateDriver(uid, { price });

// ================================================================ profiles
export async function upsertProfile(values) {
  const { error } = await supabase.from(Tables.profiles).upsert(values);
  if (error) throw error;
}

// ================================================================ yo'lovchi joylashuvi
export function parsePassengerLocation(row) {
  return {
    uid: row.id,
    position: { lat: Number(row.lat), lng: Number(row.lng) },
    updatedAt: date(row.updated_at),
  };
}

export async function savePassengerLocation(uid, pos) {
  const { error } = await supabase
    .from(Tables.passengerLocations)
    .upsert({ id: uid, lat: pos.lat, lng: pos.lng });
  if (error) throw error;
}

export async function deletePassengerLocation(uid) {
  const { error } = await supabase.from(Tables.passengerLocations).delete().eq('id', uid);
  if (error) throw error;
}

// ================================================================ orders
const parseOrderDriver = (raw, uid) =>
  raw && typeof raw === 'object' && uid
    ? {
        uid,
        name: raw.name || '',
        carModel: raw.carModel || '',
        carColor: raw.carColor || '',
        plateNumber: raw.plateNumber || '',
      }
    : null;

export function parseOrder(m) {
  try {
    return {
      id: m.id,
      passengerUid: m.passenger_id,
      fromLabel: m.from_label || '',
      toLabel: m.to_label || '',
      pickup: { lat: Number(m.pickup_lat), lng: Number(m.pickup_lng) },
      seats: Number(m.seats) || 1,
      price: m.price == null ? null : Number(m.price),
      comment: m.comment || null,
      status: m.status || 'open',
      createdAt: date(m.created_at) || new Date(),
      acceptedAt: date(m.accepted_at),
      driver: parseOrderDriver(m.driver, m.driver_id),
    };
  } catch {
    return null;
  }
}

/** Yo'lovchi uchun "faol": hali yopilmagan va juda eskirmagan. */
export function isOrderActive(o, now = Date.now()) {
  if (o.status === 'open') return now - o.createdAt <= OrdersConfig.openMaxAgeMs;
  if (o.status === 'accepted') return now - (o.acceptedAt || o.createdAt) <= OrdersConfig.activeMaxAgeMs;
  return false;
}

export class OrderUnavailableError extends Error {}

async function rpc(fn, params) {
  const { data, error } = await supabase.rpc(fn, params);
  if (error) {
    if ((error.message || '').includes('order_unavailable')) throw new OrderUnavailableError();
    throw error;
  }
  return data;
}

export const createOrder = (o, phone) =>
  rpc('create_order', {
    p_from_label: o.fromLabel,
    p_to_label: o.toLabel,
    p_pickup_lat: o.pickup.lat,
    p_pickup_lng: o.pickup.lng,
    p_seats: o.seats,
    p_price: o.price,
    p_comment: o.comment,
    p_phone: phone,
  });

export const acceptOrder = (orderId) => rpc('accept_order', { p_order_id: orderId });
export const setOrderStatus = (orderId, status) =>
  rpc('set_order_status', { p_order_id: orderId, p_status: status });

export async function fetchOrderContact(orderId) {
  const { data, error } = await supabase
    .from(Tables.orderContacts)
    .select()
    .eq('order_id', orderId)
    .maybeSingle();
  if (error) throw error;
  return data ? { passengerPhone: data.passenger_phone || '', driverPhone: data.driver_phone } : null;
}

// ================================================================ rides
export function parseRide(m) {
  const departAt = date(m.depart_at);
  if (!departAt || !m.driver_id) return null;
  return {
    id: m.id,
    driverUid: m.driver_id,
    fromLabel: m.from_label || '',
    toLabel: m.to_label || '',
    departAt,
    seats: Number(m.seats) || 1,
    price: m.price == null ? null : Number(m.price),
    comment: m.comment || null,
    phone: m.phone || '',
    status: m.status || 'active',
    driver: parseOrderDriver(m.driver, m.driver_id),
  };
}

export const RideErrors = { blocked: 'driver_blocked', limit: 'ride_limit', badTime: 'ride_bad_time' };

export class RideError extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

export async function createRide(r) {
  const { error } = await supabase.from(Tables.rides).insert({
    driver_id: r.driverUid,
    from_label: r.fromLabel,
    to_label: r.toLabel,
    depart_at: r.departAt.toISOString(),
    seats: r.seats,
    price: r.price,
    comment: r.comment,
    phone: r.phone,
  });
  if (error) {
    const msg = error.message || '';
    const kind = Object.entries(RideErrors).find(([, code]) => msg.includes(code))?.[0];
    if (kind) throw new RideError(kind);
    throw error;
  }
}

export async function cancelRide(rideId) {
  const { data, error } = await supabase
    .from(Tables.rides)
    .update({ status: 'cancelled' })
    .eq('id', rideId)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error(`rides(${rideId}) yangilanmadi`);
}

// ------------------------------------------------------------------ admin bilan yozishma

export function parseSupportMessage(row) {
  return {
    id: row.id,
    userId: row.user_id,
    fromAdmin: row.sender === 'admin',
    body: row.body,
    createdAt: new Date(row.created_at),
    readAt: row.read_at ? new Date(row.read_at) : null,
  };
}

export async function fetchSupportMessages(uid) {
  const { data, error } = await supabase
    .from(Tables.supportMessages)
    .select('*')
    .eq('user_id', uid)
    .order('created_at', { ascending: false }) // chegaradan oshsa eng so'nggilari qolsin
    .limit(500);
  if (error) throw error;
  return data;
}

export async function sendSupportMessage(uid, body) {
  const { data, error } = await supabase
    .from(Tables.supportMessages)
    .insert({ user_id: uid, sender: 'user', body: body.trim() })
    .select()
    .single();
  if (error) throw error;
  return parseSupportMessage(data);
}

/** Admin javoblarini "o'qildi" deb belgilaydi. */
export async function markSupportRead(uid) {
  const { error } = await supabase
    .from(Tables.supportMessages)
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', uid)
    .eq('sender', 'admin')
    .is('read_at', null);
  if (error) throw error;
}
