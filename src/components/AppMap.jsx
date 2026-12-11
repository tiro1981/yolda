// Xarita: kalitsiz OpenStreetMap plitkalari (qorong'i filtr bilan), markerlar, marshrut chizig'i,
// "mening joylashuvim" nuqtasi va tugmasi. Leaflet + react-leaflet.
import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { MapConfig } from '../config.js';
import { distanceMeters } from '../lib/format.js';
import { S } from '../strings.js';

// Marker ikonkalari (lucide: car-taxi-front, circle-dot, flag) — oddiy SVG matn.
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICONS = {
  driver: svg(
    '<path d="M10 2h4"/><path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8"/><path d="M7 14h.01"/><path d="M17 14h.01"/><rect width="18" height="8" x="3" y="10" rx="2"/><path d="M5 18v2"/><path d="M19 18v2"/>',
  ),
  // lucide: user, hand
  passenger: svg('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  order: svg(
    '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  ),
  start: svg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1"/>'),
  finish: svg('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>'),
};

const iconCache = {};
function markerIcon(kind) {
  if (!iconCache[kind]) {
    iconCache[kind] = L.divIcon({
      className: '',
      html: `<div class="map-marker map-marker--${kind}">${ICONS[kind] || ICONS.driver}</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
  }
  return iconCache[kind];
}

const selfIcon = L.divIcon({
  className: '',
  html: '<div class="map-self"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const ll = (p) => [p.lat, p.lng];

/** Markaz, fit va klik boshqaruvi. */
function Controller({ center, zoom, fitPoints, padTop, padBottom, onTap, locateRef }) {
  const map = useMap();
  const lastCentered = useRef(center);
  const fitKey = fitPoints.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');

  useMapEvents({ click: (e) => onTap?.({ lat: e.latlng.lat, lng: e.latlng.lng }) });

  useEffect(() => {
    if (fitPoints.length > 1) {
      map.fitBounds(L.latLngBounds(fitPoints.map(ll)), {
        paddingTopLeft: [48, 48 + padTop],
        paddingBottomRight: [48, 48 + padBottom],
        maxZoom: MapConfig.locateZoom,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    if (fitPoints.length > 1) return;
    if (distanceMeters(lastCentered.current, center) > MapConfig.recenterThresholdMeters) {
      lastCentered.current = center;
      map.setView(ll(center), map.getZoom());
    }
  }, [center, fitPoints.length, map]);

  useEffect(() => {
    if (!locateRef) return;
    locateRef.current = (p) => {
      lastCentered.current = p;
      map.setView(ll(p), MapConfig.locateZoom);
    };
  }, [locateRef, map]);

  useEffect(() => {
    // Konteyner o'lchami o'zgarsa (masalan telefon ramkasi) plitkalar to'g'ri chizilsin.
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  return null;
}

/**
 * @param {{lat:number,lng:number}} center
 * @param {Array<{id,position,title?,subtitle?,kind?,onClick?}>} markers
 */
export default function AppMap({
  center,
  zoom = MapConfig.defaultZoom,
  markers = [],
  polyline = [],
  fitPoints = [],
  myLocation = null,
  interactive = true,
  onTap,
  showLocateButton = false,
  onLocate,
  padTop = 0,
  padBottom = 0,
  className = '',
}) {
  const locateRef = useRef(null);
  const initialCenter = useMemo(() => ll(center || MapConfig.fallback), []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLocate = () => {
    if (myLocation) locateRef.current?.(myLocation);
    else onLocate?.();
  };

  return (
    <div className={`app-map ${className}`}>
      <MapContainer
        center={initialCenter}
        zoom={zoom}
        maxZoom={MapConfig.maxZoom}
        zoomControl={false}
        attributionControl
        dragging={interactive}
        scrollWheelZoom={interactive}
        doubleClickZoom={interactive}
        touchZoom={interactive}
        boxZoom={interactive}
        keyboard={interactive}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer url={MapConfig.osmTileUrl} maxZoom={MapConfig.maxZoom} attribution="© OpenStreetMap" />
        {polyline.length > 1 && (
          <Polyline positions={polyline.map(ll)} pathOptions={{ color: '#C4F135', weight: 5 }} />
        )}
        {myLocation && <Marker position={ll(myLocation)} icon={selfIcon} interactive={false} />}
        {markers.map((m) => (
          <Marker
            key={m.id}
            position={ll(m.position)}
            icon={markerIcon(m.kind || 'driver')}
            eventHandlers={m.onClick ? { click: m.onClick } : undefined}
          >
            {m.title && (
              <Tooltip direction="top" offset={[0, -18]}>
                <strong>{m.title}</strong>
                {m.subtitle && <div>{m.subtitle}</div>}
              </Tooltip>
            )}
          </Marker>
        ))}
        <Controller
          center={center || MapConfig.fallback}
          zoom={zoom}
          fitPoints={fitPoints}
          padTop={padTop}
          padBottom={padBottom}
          onTap={onTap}
          locateRef={locateRef}
        />
      </MapContainer>
      {showLocateButton && (
        <button
          type="button"
          className="map-locate"
          style={{ bottom: padBottom + 16 }}
          onClick={handleLocate}
          aria-label={S.myLocation}
          title={S.myLocation}
        >
          <LocateFixed size={22} />
        </button>
      )}
    </div>
  );
}
