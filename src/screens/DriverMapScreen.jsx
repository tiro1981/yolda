// Haydovchining to'liq ekranli xaritasi: yaqin atrofdagi buyurtmalar (olib ketish nuqtasi)
// va joylashuvini ko'rsatayotgan yo'lovchilar.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppMap from '../components/AppMap.jsx';
import OrderSheet from '../components/OrderSheet.jsx';
import { PillButton, RadiusSelector, RoundNavButton, Sheet } from '../components/ui.jsx';
import { MapConfig, NearbyConfig } from '../config.js';
import { useNearbyOrders, useNearbyPassengers } from '../hooks/data.js';
import { useLocation } from '../state/location.jsx';
import { useSession } from '../state/session.jsx';
import { S } from '../strings.js';

const PANEL_HEIGHT = 150;

export default function DriverMapScreen() {
  const navigate = useNavigate();
  const { uid, profile } = useSession();
  const location = useLocation();
  const [radius, setRadius] = useState(NearbyConfig.defaultRadiusKm);
  const { orders, error: ordersError } = useNearbyOrders(radius);
  const { passengers, error: passengersError } = useNearbyPassengers(radius);
  const [selected, setSelected] = useState(null);

  // Buyurtma bergan yo'lovchi bitta marker bo'lib (buyurtmasi bilan) ko'rinadi.
  const people = useMemo(() => {
    const withOrder = new Set((orders || []).map((x) => x.order.passengerUid));
    return (passengers || []).filter((p) => p.uid !== uid && !withOrder.has(p.uid));
  }, [orders, passengers, uid]);

  const away = (km) => `${km.toFixed(1)} ${S.kmShort} ${S.orderAway}`;
  const route = profile?.route && !profile.route.free ? profile.route : null;
  const markers = [
    ...(route ? [{ id: 'from', position: route.from, kind: 'start' }] : []),
    ...(route ? [{ id: 'to', position: route.to, kind: 'finish' }] : []),
    ...people.map((p) => ({
      id: `p-${p.uid}`,
      kind: 'passenger',
      position: p.position,
      title: S.rolePassenger,
      subtitle: away(p.distanceKm),
    })),
    ...(orders || []).map((item) => ({
      id: `o-${item.order.id}`,
      kind: 'order',
      position: item.order.pickup,
      title: `${item.order.fromLabel} → ${item.order.toLabel}`,
      subtitle: away(item.distanceKm),
      onClick: () => setSelected(item),
    })),
  ];

  const loadError = ordersError || passengersError;
  const summary = !location.position
    ? location.error?.message || S.driverStartingCaption
    : `${orders?.length ?? 0} ${S.mapOrdersSuffix} · ${people.length} ${S.mapPassengersSuffix}`;

  return (
    <main className="screen screen--dark full-map">
      <AppMap
        center={location.position || MapConfig.fallback}
        myLocation={location.position}
        polyline={route?.path}
        markers={markers}
        showLocateButton
        onLocate={location.retry}
        padBottom={PANEL_HEIGHT}
      />
      <div className="map-top pad">
        <RoundNavButton onClick={() => navigate('/driver')} />
      </div>
      <section className="map-panel stack-sm" style={{ minHeight: PANEL_HEIGHT }}>
        <div>
          <h1 className="title on-dark">{S.mapPassengersTitle}</h1>
          <p className="body text-accent" style={{ marginTop: 4 }} aria-live="polite">
            {summary}
          </p>
          {location.position && loadError && <p className="caption text-error">{S.mapLoadError}</p>}
        </div>
        {!location.position && location.error?.canRetry ? (
          <PillButton label={S.grantPermission} small onClick={location.retry} />
        ) : (
          <RadiusSelector selectedKm={radius} onSelect={setRadius} />
        )}
      </section>
      <Sheet open={!!selected} onClose={() => setSelected(null)}>
        {selected && <OrderSheet item={selected} onClose={() => setSelected(null)} />}
      </Sheet>
    </main>
  );
}
