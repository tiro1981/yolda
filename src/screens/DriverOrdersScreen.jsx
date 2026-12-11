// Haydovchi "Buyurtmalar" bo'limi: radius ichidagi ochiq yo'lovchi buyurtmalari (yaqinidan),
// bosilganda tafsilot va "qabul qilish"; tepada — o'zi qabul qilgan faol buyurtmalar.
import { useState } from 'react';
import { OrderMeta, OrderTile, PhoneLine, RouteBlock, StatusChip } from '../components/bits.jsx';
import OrderSheet from '../components/OrderSheet.jsx';
import { EmptyStateCard, LoadingView, RadiusSelector, Sheet } from '../components/ui.jsx';
import { NearbyConfig } from '../config.js';
import { useDriverActiveOrders, useNearbyOrders, useOrderContact } from '../hooks/data.js';
import { prettyPhone } from '../lib/format.js';
import { S } from '../strings.js';

function AcceptedOrderCard({ order }) {
  const contact = useOrderContact(order.id, order.acceptedAt);
  return (
    <div className="tile tile--outlined">
      <div className="tile__row">
        <RouteBlock from={order.fromLabel} to={order.toLabel} />
        <StatusChip status={order.status} />
      </div>
      <OrderMeta order={order} />
      {contact?.passengerPhone && (
        <PhoneLine label={S.orderPassengerPhone} phone={prettyPhone(contact.passengerPhone)} />
      )}
    </div>
  );
}

export default function DriverOrdersScreen() {
  const [radius, setRadius] = useState(NearbyConfig.defaultRadiusKm);
  const { orders, error, loading } = useNearbyOrders(radius);
  const mine = useDriverActiveOrders();
  const [selected, setSelected] = useState(null);

  return (
    <main className="screen screen--dark scroll pad stack-md">
      <div>
        <h1 className="greeting on-dark">{S.ordersTitle}</h1>
        <p className="body text-accent" style={{ marginTop: 4 }}>
          {S.ordersDriverSubtitle}
        </p>
      </div>
      {mine.length > 0 && (
        <section className="stack-sm" style={{ marginTop: 8 }}>
          <h2 className="section on-dark">{S.orderMine}</h2>
          {mine.map((o) => (
            <AcceptedOrderCard key={o.id} order={o} />
          ))}
        </section>
      )}
      <RadiusSelector selectedKm={radius} onSelect={setRadius} />
      {loading ? (
        <LoadingView />
      ) : error ? (
        <p className="body on-dark">{error.message || S.genericError}</p>
      ) : orders.length === 0 ? (
        <EmptyStateCard title={S.orderNoneNearbyTitle} subtitle={S.orderNoneNearbyBody} />
      ) : (
        <div className="stack-xs">
          {orders.map((item) => (
            <OrderTile key={item.order.id} item={item} onClick={() => setSelected(item)} />
          ))}
        </div>
      )}
      <Sheet open={!!selected} onClose={() => setSelected(null)}>
        {selected && <OrderSheet item={selected} onClose={() => setSelected(null)} />}
      </Sheet>
    </main>
  );
}
