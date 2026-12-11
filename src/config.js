// Biznes-mantiq konstantalari (Flutter'dagi lib/core/constants/app_config.dart bilan bir xil).

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://tpxonitadhyfwnpqbmui.supabase.co';
// Ochiq (publishable) kalit — brauzerda turishi xavfsiz, himoya RLS'da. Secret kalitni hech qachon yozmang.
export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_z5c7m4QTEVfKF-pF4Cc9Mw_Crs43tn1';

export const LocationConfig = {
  distanceFilterMeters: 20,
  heartbeatMs: 15_000,
  minWriteIntervalMs: 5_000,
};

export const NearbyConfig = {
  ghostThresholdMs: 2 * 60 * 1000,
  averageSpeedKmh: 30,
  radiusOptionsKm: [1, 3, 5],
  defaultRadiusKm: 3,
};

export const MapConfig = {
  fallback: { lat: 41.311081, lng: 69.240562 },
  defaultZoom: 14.5,
  miniMapZoom: 15.5,
  locateZoom: 16,
  maxZoom: 19,
  recenterThresholdMeters: 150,
  osmTileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
};

export const RouteServiceConfig = {
  osrmBaseUrl: 'https://router.project-osrm.org',
  nominatimBaseUrl: 'https://nominatim.openstreetmap.org',
  language: 'uz',
  countryCodes: 'uz',
  searchLimit: 5,
  reverseZoom: 16,
  searchBoxDeg: 0.45,
  requestTimeoutMs: 8_000,
  searchDebounceMs: 500,
  searchMinChars: 3,
};

export const Tables = {
  profiles: 'profiles',
  drivers: 'drivers',
  orders: 'orders',
  orderContacts: 'order_contacts',
  rides: 'rides',
  supportMessages: 'support_messages',
  passengerLocations: 'passenger_locations',
};

export const StorageKeys = {
  selectedRole: 'faol.selected_role',
  contactPhone: 'faol.contact_phone',
  ratePerKm: 'faol.rate_per_km',
  meterTrip: 'faol.meter_trip',
  shareLocation: 'faol.share_location',
};

export const PhoneConfig = { countryCode: '+998', localDigits: 9 };

export const DriverProfileConfig = {
  nameMaxLength: 40,
  carFieldMaxLength: 30,
  plateMinLength: 6,
  plateMaxLength: 12,
};

export const PriceConfig = { maxDigits: 7 };

/** Taksometr: GPS xatolarini saralash chegaralari. */
export const MeterConfig = {
  maxAccuracyMeters: 50,
  minStepMeters: 15,
  maxSpeedKmh: 180,
  geoOptions: { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
};

export const OrdersConfig = {
  openMaxAgeMs: 2 * 60 * 60 * 1000,
  activeMaxAgeMs: 6 * 60 * 60 * 1000,
  minSeats: 1,
  maxSeats: 4,
  labelMaxLength: 80,
  commentMaxLength: 200,
};

export const RidesConfig = {
  visibleAfterDepartureMs: 30 * 60 * 1000,
  maxDaysAhead: 14,
  minSeats: 1,
  maxSeats: 8,
  defaultSeats: 4,
  maxActive: 5,
};

export const SPLASH_MIN_MS = 900;

export const SupportConfig = {
  maxLength: 1000,
};
