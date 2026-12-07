// OSRM (marshrut) va Nominatim (manzil) ochiq serverlari — kalitsiz, faqat ishlab chiqish uchun.
// Production'da o'z serveri yoki pullik provayder kerak (ochiq serverlarda so'rov cheklovi bor).
import { RouteServiceConfig as C } from '../config.js';
import { distanceMeters, etaMinutes } from './format.js';

async function getJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), C.requestTimeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Marshrut: yo'l chizig'i, masofa, vaqt. Server javob bermasa — to'g'ri chiziq (isApproximate). */
export async function route(from, to) {
  try {
    const url =
      `${C.osrmBaseUrl}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}` +
      '?overview=simplified&geometries=geojson';
    const body = await getJson(url);
    const r = body.routes[0];
    return {
      points: r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceMeters: r.distance,
      durationSeconds: r.duration,
      isApproximate: false,
    };
  } catch (e) {
    console.warn("Marshrut olinmadi, to'g'ri chiziq ishlatiladi:", e);
    const meters = distanceMeters(from, to);
    return {
      points: [from, to],
      distanceMeters: meters,
      durationSeconds: etaMinutes(meters / 1000) * 60,
      isApproximate: true,
    };
  }
}

const nominatim = (path, params) =>
  getJson(
    `${C.nominatimBaseUrl}/${path}?` +
      new URLSearchParams({ format: 'jsonv2', 'accept-language': C.language, ...params }),
  );

/** Manzilning eng tushunarli qisqa nomi: mahalla → tuman → ko'cha → nom. */
function shortName(item) {
  const a = item.address || {};
  for (const key of ['neighbourhood', 'suburb', 'quarter', 'city_district', 'road']) {
    if (a[key]) return a[key];
  }
  return item.name || null;
}

export async function reverseGeocode(pos) {
  try {
    const body = await nominatim('reverse', {
      lat: pos.lat,
      lon: pos.lng,
      zoom: C.reverseZoom,
    });
    return body && !body.error ? shortName(body) : null;
  } catch (e) {
    console.warn('Manzil nomi olinmadi:', e);
    return null;
  }
}

export async function searchPlaces(query, near) {
  try {
    const params = {
      q: query,
      countrycodes: C.countryCodes,
      limit: C.searchLimit,
      addressdetails: 1,
    };
    if (near) {
      const d = C.searchBoxDeg;
      params.viewbox = `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`;
    }
    const body = await nominatim('search', params);
    if (!Array.isArray(body)) return [];
    return body.map((raw) => ({
      label: shortName(raw) || raw.display_name || '',
      detail: raw.display_name || null,
      position: { lat: parseFloat(raw.lat), lng: parseFloat(raw.lon) },
    }));
  } catch (e) {
    console.warn('Manzil qidiruvi xatosi:', e);
    return [];
  }
}
