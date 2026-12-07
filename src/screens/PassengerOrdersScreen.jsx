// Yo'lovchi "Buyurtma" bo'limi: faol buyurtma holati (haydovchi kutilmoqda / topildi) yoki
// "Yangi buyurtma" tugmasi, oldingi buyurtmalar va haydovchilar e'lonlari.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CarTaxiFront, Check, Phone, Plus, Route as RouteIcon } from 'lucide-react';
import {
  OrderMeta,
  PhoneLine,
  RideMeta,
  RideTile,
  RouteBlock,
  StatusChip,
  carLine,
} from '../components/bits.jsx';
import { Card, EmptyStateCard, LoadingView, PillButton, PulsingDot, Sheet } from '../components/ui.jsx';
import { useNow } from '../hooks/useNow.js';
import { useOrderContact, usePassengerOrders, useUpcomingRides } from '../hooks/data.js';
import { isOrderActive, setOrderStatus } from '../lib/api.js';
import { prettyPhone } from '../lib/format.js';
import { useToast } from '../state/toast.jsx';
import { S } from '../strings.js';

function ActiveOrderCard({ order }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const driver = order.driver;
  const accepted = order.status === 'accepted' && !!driver;
  const contact = useOrderContact(order.id, order.acceptedAt);

  const set = async (status) => {
    setBusy(status);
    try {
      await setOrderStatus(order.id, status);
    } catch (e) {
      console.warn("Buyurtma holati o'zgarmadi:", e);
      toast(S.orderActionError);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack-md">
      <Card tone="elevated">
        <div className="row gap-xs">
          <PulsingDot animate={!accepted} />
          <span className="section text-accent grow">{accepted ? S.orderAccepted : S.orderWaiting}</span>
          <StatusChip status={order.status} />
        </div>
        {!accepted && (
          <p className="caption" style={{ marginTop: 4 }}>
            {S.orderWaitingBody}
          </p>
        )}
        <div style={{ height: 20 }} />
        <RouteBlock from={order.fromLabel} to={order.toLabel} large />
        <div style={{ height: 16 }} />
        <OrderMeta order={order} />
        {order.comment && (
          <p className="caption on-dark" style={{ marginTop: 8 }}>
            {order.comment}
          </p>
        )}
      </Card>
      {accepted && (
        <>
          <Card tone="accent">
            <div className="row gap-md">
              <CarTaxiFront size={32} />
              <div className="grow">
                <div className="title">{driver.name}</div>
                <div className="body">
                  {driver.carModel} · {driver.carColor}
                </div>
              </div>
              <span className="plate">{driver.plateNumber}</span>
            </div>
          </Card>
          {contact?.driverPhone && (
            <PhoneLine label={S.orderDriverPhone} phone={prettyPhone(contact.driverPhone)} />
          )}
          <PillButton
            label={S.orderComplete}
            icon={Check}
            loading={busy === 'completed'}
            disabled={busy != null}
            onClick={() => set('completed')}
          />
        </>
      )}
      <PillButton
        label={S.orderCancel}
        variant="light"
        loading={busy === 'cancelled'}
        disabled={busy != null}
        onClick={() => set('cancelled')}
      />
    </div>
  );
}

function HistoryTile({ order }) {
  return (
    <div className="tile tile--static">
      <div className="tile__row">
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="section on-dark ellipsis">
            {order.fromLabel} → {order.toLabel}
          </div>
          {order.driver && (
            <div className="caption ellipsis">
              {order.driver.name} · {order.driver.carModel} · {order.driver.plateNumber}
            </div>
          )}
        </div>
        <StatusChip status={order.status} />
      </div>
    </div>
  );
}

function RideSheet({ ride }) {
  return (
    <div className="stack-md">
      <h2 className="title on-dark">{S.rideDetailsTitle}</h2>
      <RouteBlock from={ride.fromLabel} to={ride.toLabel} large />
      <RideMeta ride={ride} />
      {ride.driver && (
        <div>
          <div className="section on-dark">{ride.driver.name}</div>
          <div className="body text-accent">{carLine(ride.driver)}</div>
        </div>
      )}
      {ride.comment && <p className="body on-dark">{ride.comment}</p>}
      <PhoneLine label={S.rideDriverPhone} phone={prettyPhone(ride.phone)} />
      <a className="pill pill--accent" href={`tel:${ride.phone}`}>
        <Phone size={20} />
        <span>{S.rideCall}</span>
      </a>
    </div>
  );
}

function UpcomingRidesSection() {
  const { rides, error, loading } = useUpcomingRides();
  const [selected, setSelected] = useState(null);
  return (
    <section className="stack-sm">
      <div>
        <h2 className="section on-dark">{S.ridesTitle}</h2>
        <p className="caption">{S.ridesSubtitle}</p>
      </div>
      {loading ? (
        <LoadingView />
      ) : error ? (
        <p className="body on-dark">{S.genericError}</p>
      ) : rides.length === 0 ? (
        <EmptyStateCard title={S.ridesEmptyTitle} subtitle={S.ridesEmptyBody} icon={RouteIcon} />
      ) : (
        <div className="stack-xs">
          {rides.map((ride) => (
            <RideTile key={ride.id} ride={ride} onClick={() => setSelected(ride)} />
          ))}
        </div>
      )}
      <Sheet open={!!selected} onClose={() => setSelected(null)}>
        {selected && <RideSheet ride={selected} />}
      </Sheet>
    </section>
  );
}

export default function PassengerOrdersScreen() {
  const navigate = useNavigate();
  const { orders, error, loading } = usePassengerOrders();
  const now = useNow(60_000);
  const list = orders || [];
  const active = list.find((o) => isOrderActive(o, now));
  const history = list.filter((o) => o !== active);

  return (
    <main className="screen screen--dark scroll pad stack-md">
      <div>
        <h1 className="greeting on-dark">{S.ordersTitle}</h1>
        <p className="body text-accent" style={{ marginTop: 4 }}>
          {S.ordersPassengerSubtitle}
        </p>
      </div>
      <div style={{ height: 8 }} />
      {loading ? (
        <LoadingView />
      ) : error ? (
        <p className="body on-dark">{S.genericError}</p>
      ) : (
        <>
          {active ? (
            <ActiveOrderCard order={active} />
          ) : (
            <>
              {list.length === 0 && <EmptyStateCard title={S.orderEmptyTitle} subtitle={S.orderEmptyBody} />}
              <PillButton label={S.orderNew} icon={Plus} onClick={() => navigate('/passenger/order-new')} />
            </>
          )}
          {history.length > 0 && (
            <section className="stack-xs" style={{ marginTop: 16 }}>
              <h2 className="section on-dark" style={{ marginBottom: 4 }}>
                {S.orderHistory}
              </h2>
              {history.map((o) => (
                <HistoryTile key={o.id} order={o} />
              ))}
            </section>
          )}
        </>
      )}
      <div style={{ height: 16 }} />
      <UpcomingRidesSection />
    </main>
  );
}
