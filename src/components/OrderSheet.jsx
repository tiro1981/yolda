// Ochiq buyurtma tafsiloti va "Qabul qilish" (Sheet ichida): buyurtmalar ro'yxati va xarita uchun.
import { useState } from 'react';
import { Check } from 'lucide-react';
import { acceptOrder, OrderUnavailableError } from '../lib/api.js';
import { S } from '../strings.js';
import { OrderMeta, RouteBlock } from './bits.jsx';
import { PillButton } from './ui.jsx';

export default function OrderSheet({ item, onClose }) {
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState(null);
  const { order } = item;

  const accept = async () => {
    setAccepting(true);
    setError(null);
    try {
      await acceptOrder(order.id);
      onClose();
    } catch (e) {
      setAccepting(false);
      if (e instanceof OrderUnavailableError) setError(S.orderTaken);
      else {
        console.warn('Buyurtma qabul qilinmadi:', e);
        setError(S.orderActionError);
      }
    }
  };

  return (
    <div className="stack-md">
      <div className="row">
        <h2 className="title on-dark grow">{S.orderDetailsTitle}</h2>
        <span className="body text-accent">
          {item.distanceKm.toFixed(1)} {S.kmShort} {S.orderAway}
        </span>
      </div>
      <RouteBlock from={order.fromLabel} to={order.toLabel} large />
      <OrderMeta order={order} />
      {order.comment && <p className="body on-dark">{order.comment}</p>}
      {error && <p className="body text-error">{error}</p>}
      <PillButton
        label={S.orderAccept}
        icon={Check}
        loading={accepting}
        disabled={error === S.orderTaken}
        onClick={accept}
      />
    </div>
  );
}
