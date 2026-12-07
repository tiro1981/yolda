// Formatlash va geografik hisob-kitoblar: narx, vaqt, telefon, masofa.
import { NearbyConfig, PhoneConfig } from '../config.js';
import { S } from '../strings.js';

// ---------------------------------------------------------------- narx
/** 15000 → "15 000". */
export function priceDigits(value) {
  return String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export const priceSum = (value) => `${priceDigits(value)} ${S.currencySum}`;

// ---------------------------------------------------------------- vaqt
const pad = (n) => String(n).padStart(2, '0');

/** 1s 05d / 12d. */
export function duration(ms) {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}s ${pad(m)}d` : `${m}d`;
}

/** "hozirgina" / "12s oldin". */
export function agoShort(ms) {
  return ms < 5000 ? S.justNow : `${Math.floor(ms / 1000)}${S.secondsAgoSuffix}`;
}

/** "hozirgina" / "12 daq oldin" / "2 soat oldin". */
export function agoLong(ms) {
  const min = Math.floor(ms / 60000);
  if (min < 1) return S.justNow;
  if (min < 60) return `${min} ${S.minutesAgoSuffix}`;
  return `${Math.floor(min / 60)} ${S.hoursAgoSuffix}`;
}

export const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const dayMonth = (d) => `${d.getDate()}-${S.months[d.getMonth()]}`;
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** "Bugun, 14:30" / "Ertaga, 08:00" / "3-dekabr, 09:15". */
export function departure(at, now = new Date()) {
  const diff = Math.round((startOfDay(at) - startOfDay(now)) / 86400000);
  if (diff === 0) return `${S.today}, ${clock(at)}`;
  if (diff === 1) return `${S.tomorrow}, ${clock(at)}`;
  return `${dayMonth(at)}, ${clock(at)}`;
}

/** "12.4 km · 25 daq". */
export function routeSummary(distanceMeters, durationSeconds) {
  const km = (distanceMeters / 1000).toFixed(1);
  const min = Math.max(1, Math.round(durationSeconds / 60));
  return `${km} ${S.kmShort} · ${min} ${S.minShort}`;
}

// ---------------------------------------------------------------- telefon (+998)
export const digitsOnly = (s) => (s || '').replace(/\D/g, '');

/** 9 raqam → "90 123 45 67". */
export function formatLocalPhone(input) {
  const d = digitsOnly(input).slice(0, PhoneConfig.localDigits);
  const groups = [2, 3, 2, 2];
  const out = [];
  let i = 0;
  for (const size of groups) {
    if (i >= d.length) break;
    out.push(d.slice(i, i + size));
    i += size;
  }
  return out.join(' ');
}

export const isPhoneComplete = (masked) => digitsOnly(masked).length === PhoneConfig.localDigits;
export const toE164 = (masked) => `${PhoneConfig.countryCode}${digitsOnly(masked)}`;

/** "+998901234567" → "90 123 45 67" (forma uchun). */
export function localFromE164(e164) {
  if (!e164) return '';
  const d = digitsOnly(e164);
  const code = digitsOnly(PhoneConfig.countryCode);
  return formatLocalPhone(d.startsWith(code) ? d.slice(code.length) : d);
}

/** "+998901234567" → "+998 90 123 45 67". */
export const prettyPhone = (e164) => `${PhoneConfig.countryCode} ${localFromE164(e164)}`;

// ---------------------------------------------------------------- geo
const rad = (deg) => (deg * Math.PI) / 180;

export function distanceKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const distanceMeters = (a, b) => distanceKm(a, b) * 1000;

/** Shahar bo'yicha o'rtacha tezlikda taxminiy vaqt (kamida 1 daqiqa). */
export const etaMinutes = (km) => Math.max(1, Math.round((km / NearbyConfig.averageSpeedKmh) * 60));

export const samePoint = (a, b) => !!a && !!b && a.lat === b.lat && a.lng === b.lng;

export const initials = (name) =>
  (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';
