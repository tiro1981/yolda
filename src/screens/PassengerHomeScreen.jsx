// Yo'lovchi "Asosiy" bo'limi: to'liq ekran xarita + pastki qora panelda radius va yaqin haydovchilar ro'yxati.
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CarTaxiFront, Route as RouteIcon } from 'lucide-react';
import AppMap from '../components/AppMap.jsx';
import { EmptyStateCard, LoadingView, PillButton, RadiusSelector } from '../components/ui.jsx';
import { MapConfig, NearbyConfig } from '../config.js';
import { useNearbyDrivers } from '../hooks/data.js';
import { priceSum } from '../lib/format.js';
import { S } from '../strings.js';

function DriverTile({ item, onClick }) {
  const d = item.driver;
  return (
    <button type="button" className="driver-tile" onClick={onClick}>
      <span className="driver-tile__icon">
        <CarTaxiFront size={24} />
      </span>
      <span className="driver-tile__main">
        <span className="section on-dark">{d.name}</span>
        <span className="caption ellipsis">
          {d.carModel} · {d.carColor} · {d.plateNumber}
        </span>
        {d.routeLabel && (
          <span className="caption text-accent ellipsis row gap-xxs">
            <RouteIcon size={16} />
            {d.routeLabel}
          </span>
        )}
      </span>
      <span className="driver-tile__side">
        <span className="section text-accent">
          {item.etaMinutes} {S.minShort}
        </span>
        <span className="caption">
          {item.distanceKm.toFixed(1)} {S.kmShort}
        </span>
        {d.price != null && <span className="caption on-dark">{priceSum(d.price)}</span>}
      </span>
    </button>
  );
}

const SNAP = { min: 0.2, initial: 0.38, max: 0.85 };

export default function PassengerHomeScreen() {
  const navigate = useNavigate();
  const [radius, setRadius] = useState(NearbyConfig.defaultRadiusKm);
  const { drivers, error, loading, location } = useNearbyDrivers(radius);
  const list = drivers || [];

  // Pastki panel balandligi (ekran ulushi): sudrab yoki tutqichga bosib o'zgartiriladi.
  const [sheet, setSheet] = useState(SNAP.initial);
  const drag = useRef(null);
  const onPointerDown = (e) => {
    drag.current = { y: e.clientY, start: sheet, h: e.currentTarget.closest('.screen').clientHeight };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const { y, start, h } = drag.current;
    setSheet(Math.min(SNAP.max, Math.max(SNAP.min, start + (y - e.clientY) / h)));
  };
  const onPointerUp = (e) => {
    if (!drag.current) return;
    const moved = Math.abs(e.clientY - drag.current.y) > 4;
    drag.current = null;
    if (!moved) setSheet((s) => (s < SNAP.max - 0.05 ? SNAP.max : SNAP.initial));
  };

  return (
    <main className="screen screen--dark full-map">
      <AppMap
        center={location.position || MapConfig.fallback}
        myLocation={location.position}
        showLocateButton
        onLocate={location.retry}
        padBottom={typeof window !== 'undefined' ? window.innerHeight * sheet : 0}
        markers={list.map((item) => ({
          id: item.driver.uid,
          position: item.driver.position,
          title: item.driver.name,
          subtitle: `${item.driver.carModel} · ${item.driver.plateNumber}`,
        }))}
      />
      <div className="map-top pad">
        <span className="greeting-pill section">{S.passengerHomeGreeting}</span>
      </div>
      <section className="drivers-sheet" style={{ height: `${sheet * 100}%` }}>
        <div
          className="drivers-sheet__handle"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          role="button"
          aria-label="Panelni kattalashtirish"
        >
          <span />
        </div>
        <div className="drivers-sheet__body stack-md">
          <div>
            <h2 className="title on-dark">{S.nearbyTitle}</h2>
            <p className="body text-accent" style={{ marginTop: 4 }}>
              {drivers == null ? S.loading : `${drivers.length} ${S.nearbyCountSuffix}`}
            </p>
          </div>
          <RadiusSelector selectedKm={radius} onSelect={setRadius} />
          {loading ? (
            <LoadingView />
          ) : error ? (
            <div className="stack-md">
              <p className="body on-dark">{error.message || S.genericError}</p>
              {(error.canRetry ?? true) && (
                <PillButton label={S.grantPermission} small onClick={location.retry} />
              )}
            </div>
          ) : list.length === 0 ? (
            <EmptyStateCard title={S.noDriversTitle} subtitle={S.noDriversBody} />
          ) : (
            <div className="stack-xs">
              {list.map((item) => (
                <DriverTile
                  key={item.driver.uid}
                  item={item}
                  onClick={() => navigate(`/passenger/driver/${item.driver.uid}`, { state: { radius } })}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
