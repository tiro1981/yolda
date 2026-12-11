// Taksometr hisobi (sof funksiyalar): GPS nuqtalaridan yurilgan masofa va narx.
import { MeterConfig as C } from '../config.js';
import { distanceMeters } from './format.js';

export const newTrip = (ratePerKm, now = Date.now()) => ({
  ratePerKm, // safar boshidagi narx: keyin o'zgartirilsa ham shu safarga ta'sir qilmaydi
  startedAt: now,
  endedAt: null,
  meters: 0,
  last: null, // oxirgi hisobga olingan nuqta: { lat, lng, at }
});

export const isAccurate = (fix) => fix.accuracy <= C.maxAccuracyMeters;

/**
 * Yangi GPS nuqtasini safarga qo'shadi. fix: { lat, lng, accuracy, at }.
 * Turgan joyda GPS "sakrashi" masofa bo'lib yig'ilmasligi uchun siljish aniqlik xatosidan katta bo'lishi kerak;
 * real bo'lmagan tezlikdagi sakrashlar tashlab yuboriladi.
 */
export function addFix(trip, fix) {
  if (!isAccurate(fix)) return trip;
  const { last } = trip;
  const point = { lat: fix.lat, lng: fix.lng, at: fix.at };
  if (!last) return { ...trip, last: point };
  const moved = distanceMeters(last, fix);
  if (moved < Math.max(C.minStepMeters, fix.accuracy)) return trip;
  const hours = (fix.at - last.at) / 3_600_000;
  if (hours <= 0 || moved / 1000 / hours > C.maxSpeedKmh) return trip;
  return { ...trip, meters: trip.meters + moved, last: point };
}

/** Ekranda ko'rinadigan km (2 xona) — narx ham aynan shundan hisoblanadi. */
export const tripKm = (trip) => Math.round(trip.meters / 10) / 100;
export const tripFare = (trip) => Math.round(tripKm(trip) * trip.ratePerKm);
