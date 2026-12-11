// Haydovchi "Asosiy" bo'limi: faol rejim, faollik vaqti, oxirgi yangilanish, e'lonlar, yo'nalish va mini xarita.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Gauge, Maximize2, Pencil, Route as RouteIcon, X } from 'lucide-react';
import AppMap from '../components/AppMap.jsx';
import { RideMeta, RouteBlock } from '../components/bits.jsx';
import {
  AccentCtaCard,
  Card,
  ConfirmDialog,
  PillButton,
  PulsingDot,
} from '../components/ui.jsx';
import { MapConfig, RidesConfig } from '../config.js';
import { useMyRides } from '../hooks/data.js';
import { useNow } from '../hooks/useNow.js';
import { cancelRide, setDriverRoute } from '../lib/api.js';
import { agoShort, duration, priceSum, routeSummary } from '../lib/format.js';
import { tripFare, tripKm } from '../lib/meter.js';
import { useMeter } from '../state/meter.jsx';
import { usePresence } from '../state/presence.jsx';
import { useSession } from '../state/session.jsx';
import { useToast } from '../state/toast.jsx';
import { S } from '../strings.js';

function StatusCard({ presence, onToggle }) {
  const online = presence.isOnline;
  const caption =
    presence.status === 'online'
      ? S.driverOnlineCaption
      : presence.status === 'starting'
        ? S.driverStartingCaption
        : S.driverOfflineCaption;
  return (
    <Card tone={online ? 'accent' : 'dark'} large aria-live="polite">
      <div className="row gap-xs">
        <PulsingDot color={online ? 'var(--dark)' : 'var(--muted)'} animate={online} />
        <span className={`caption${online ? ' on-accent' : ''}`}>{caption}</span>
      </div>
      <h2 className={`display${online ? '' : ' on-dark'}`} style={{ margin: '16px 0 24px' }}>
        {online ? S.driverOnlineTitle : S.driverOfflineTitle}
      </h2>
      <PillButton
        label={online ? S.goOffline : S.goOnline}
        trailingArrow={!online}
        variant={online ? 'dark' : 'accent'}
        loading={presence.isBusy}
        onClick={onToggle}
      />
    </Card>
  );
}

function StatsRow({ presence }) {
  const now = useNow(1000);
  const active = presence.isOnline && presence.onlineSince ? now - presence.onlineSince : 0;
  return (
    <div className="grid-2">
      <Card tone="dark">
        <span className="caption">{S.activeTime}</span>
        <div className="stat-small text-accent">{duration(active)}</div>
      </Card>
      <Card tone="surface">
        <span className="caption">{S.lastUpdate}</span>
        <div className="stat-small ellipsis">
          {presence.isOnline && presence.lastSentAt ? agoShort(now - presence.lastSentAt) : '—'}
        </div>
      </Card>
    </div>
  );
}

/** Taksometrga kirish; safar ketayotgan bo'lsa joriy masofa va narx ko'rinadi. */
function MeterCard() {
  const navigate = useNavigate();
  const { trip, running } = useMeter();
  return (
    <Card tone="dark" onClick={() => navigate('/driver/meter')}>
      <div className="row gap-sm">
        <Gauge size={24} className="text-accent" />
        <div className="grow">
          <div className="section on-dark">{S.meterTitle}</div>
          <span className={`caption${running ? ' text-accent' : ''}`}>
            {running
              ? `${tripKm(trip).toFixed(2)} ${S.kmShort} · ${priceSum(tripFare(trip))}`
              : S.meterCardHint}
          </span>
        </div>
        <ChevronRight size={22} className="muted" />
      </div>
    </Card>
  );
}

function MyRidesSection() {
  const navigate = useNavigate();
  const toast = useToast();
  const rides = useMyRides();
  const [confirm, setConfirm] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const atLimit = rides.length >= RidesConfig.maxActive;

  const doCancel = async () => {
    const ride = confirm;
    setConfirm(null);
    setCancelling(ride.id);
    try {
      await cancelRide(ride.id);
      toast(S.rideCancelled);
    } catch (e) {
      console.warn("E'lon bekor qilinmadi:", e);
      toast(S.orderActionError);
    } finally {
      setCancelling(null);
    }
  };

  return (
    <section className="stack-sm">
      <AccentCtaCard
        title={S.rideNew}
        subtitle={atLimit ? S.rideErrLimit : S.rideNewHint}
        onClick={atLimit ? undefined : () => navigate('/driver/ride-new')}
      />
      {rides.length > 0 && (
        <>
          <h3 className="section" style={{ marginTop: 12 }}>
            {S.rideMine}
          </h3>
          {rides.map((ride) => (
            <div key={ride.id} className="my-ride">
              <RouteBlock from={ride.fromLabel} to={ride.toLabel} />
              <RideMeta ride={ride} />
              {ride.comment && <p className="caption on-dark">{ride.comment}</p>}
              <div className="row end">
                <button
                  type="button"
                  className="text-btn text-btn--danger"
                  disabled={cancelling === ride.id}
                  onClick={() => setConfirm(ride)}
                >
                  {S.rideCancel}
                </button>
              </div>
            </div>
          ))}
        </>
      )}
      <ConfirmDialog
        open={!!confirm}
        title={S.rideCancelTitle}
        body={S.rideCancelBody}
        cancelLabel={S.rideKeep}
        confirmLabel={S.rideCancel}
        onCancel={() => setConfirm(null)}
        onConfirm={doCancel}
      />
    </section>
  );
}

function RouteCard({ route, onEdit, onDelete }) {
  if (!route) {
    return (
      <Card tone="accent" onClick={onEdit}>
        <div className="row gap-sm">
          <div className="grow">
            <div className="section">{S.routeAdd}</div>
            <p className="body" style={{ marginTop: 4 }}>
              {S.routeEmptyBody}
            </p>
          </div>
          <RouteIcon size={32} />
        </div>
      </Card>
    );
  }
  return (
    <Card tone="surface">
      <div className="row">
        <span className="caption grow">{S.routeTitle}</span>
        <button type="button" className="icon-btn" onClick={onDelete} aria-label={S.routeDelete} title={S.routeDelete}>
          <X size={22} />
        </button>
      </div>
      <div className="section">{route.label}</div>
      <p className="body" style={{ margin: '4px 0 16px' }}>
        {route.free ? S.routeFreeSummary : routeSummary(route.distanceMeters, route.durationSeconds)}
      </p>
      <PillButton label={S.routeEdit} icon={Pencil} variant="dark" small onClick={onEdit} />
    </Card>
  );
}

export default function DriverHomeScreen() {
  const navigate = useNavigate();
  const { uid, profile } = useSession();
  const presence = usePresence();
  const resumed = useRef(false);

  // Oldingi seansda faol qolgan bo'lsa (is_online=true) joylashuv yuborishni davom ettiramiz.
  useEffect(() => {
    if (resumed.current || !profile) return;
    resumed.current = true;
    if (profile.isOnline && presence.status === 'offline') presence.goOnline(uid);
  }, [profile, presence, uid]);

  const toggle = () => (presence.isOnline ? presence.goOffline() : presence.goOnline(uid));

  const deleteRoute = async () => {
    try {
      await setDriverRoute(uid, null);
    } catch (e) {
      console.warn("Yo'nalish o'chirilmadi:", e);
    }
  };

  const route = profile?.route;
  const path = route && !route.free ? route.path : [];

  return (
    <main className="screen scroll pad stack-md">
      <StatusCard presence={presence} onToggle={toggle} />
      {presence.error && <p className="caption text-error">{presence.error.message || S.genericError}</p>}
      <StatsRow presence={presence} />
      <MeterCard />
      <MyRidesSection />
      <RouteCard route={route} onEdit={() => navigate('/driver/route')} onDelete={deleteRoute} />
      <div className="mini-map">
        <AppMap
          center={presence.position || MapConfig.fallback}
          zoom={MapConfig.miniMapZoom}
          interactive={false}
          myLocation={presence.position}
          polyline={path}
          fitPoints={path}
          markers={[
            ...(route?.from ? [{ id: 'from', position: route.from, kind: 'start' }] : []),
            ...(route?.to ? [{ id: 'to', position: route.to, kind: 'finish' }] : []),
          ]}
        />
        <button
          type="button"
          className="mini-map__open"
          onClick={() => navigate('/driver/map')}
          aria-label={S.mapOpen}
        >
          <span>
            <Maximize2 size={18} />
          </span>
        </button>
      </div>
      <p className="caption">{S.backgroundHint}</p>
    </main>
  );
}
