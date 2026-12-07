// Buyurtma va e'lon bo'laklari (qora fon uchun): holat belgisi, marshrut bloki, meta qatorlar,
// telefon qatori, ro'yxat kartochkalari.
import {
  Armchair,
  Banknote,
  Car,
  CircleDot,
  Clock,
  Copy,
  Flag,
  Phone,
  User,
} from 'lucide-react';
import { useNow } from '../hooks/useNow.js';
import { agoLong, departure, priceSum } from '../lib/format.js';
import { useToast } from '../state/toast.jsx';
import { S } from '../strings.js';

export function StatusChip({ status }) {
  const active = status === 'open' || status === 'accepted';
  return <span className={`status-chip${active ? ' is-active' : ''}`}>{S.orderStatus[status]}</span>;
}

/** Ikki qatorli marshrut: start (doira) va manzil (bayroq). */
export function RouteBlock({ from, to, large = false }) {
  const cls = large ? 'title on-dark' : 'section on-dark';
  return (
    <div className="route-block">
      <div>
        <CircleDot size={20} className="text-accent" />
        <span className={cls}>{from}</span>
      </div>
      <div>
        <Flag size={20} className="text-accent" />
        <span className={cls}>{to}</span>
      </div>
    </div>
  );
}

function MetaPill({ icon: Icon, text, highlight = false, filled = false }) {
  return (
    <span className={`meta-pill${filled ? ' is-filled' : ''}${highlight ? ' is-highlight' : ''}`}>
      <Icon size={16} />
      {text}
    </span>
  );
}

/** "2 kishi · 20 000 so'm · 5 daq oldin". */
export function OrderMeta({ order, showAge = true }) {
  const now = useNow(30_000);
  return (
    <div className="meta">
      <MetaPill icon={User} text={`${order.seats} ${S.orderSeatsSuffix}`} />
      <MetaPill
        icon={Banknote}
        text={order.price == null ? S.orderPriceNegotiable : priceSum(order.price)}
        highlight={order.price != null}
      />
      {showAge && <span className="caption">{agoLong(now - order.createdAt)}</span>}
    </div>
  );
}

/** "Bugun, 14:30 · 3 joy · 120 000 so'm". */
export function RideMeta({ ride }) {
  const now = useNow(60_000);
  return (
    <div className="meta">
      <MetaPill icon={Clock} text={departure(ride.departAt, new Date(now))} filled />
      <MetaPill icon={Armchair} text={`${ride.seats} ${S.rideSeatsFree}`} />
      <MetaPill
        icon={Banknote}
        text={ride.price == null ? S.orderPriceNegotiable : priceSum(ride.price)}
      />
    </div>
  );
}

/** Telefon raqami va "nusxalash" tugmasi. */
export function PhoneLine({ label, phone }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(phone);
      toast(S.orderCopied);
    } catch {
      /* ruxsat yo'q */
    }
  };
  return (
    <div className="phone-line">
      <Phone size={24} className="text-accent" />
      <div className="phone-line__text">
        <span className="caption">{label}</span>
        <a className="section on-dark" href={`tel:${phone.replace(/\s/g, '')}`}>
          {phone}
        </a>
      </div>
      <button type="button" className="icon-btn" onClick={copy} aria-label={S.orderCopy} title={S.orderCopy}>
        <Copy size={20} />
      </button>
    </div>
  );
}

/** Haydovchi ro'yxatidagi ochiq buyurtma. */
export function OrderTile({ item, onClick }) {
  const { order } = item;
  return (
    <button type="button" className="tile" onClick={onClick}>
      <div className="tile__row">
        <RouteBlock from={order.fromLabel} to={order.toLabel} />
        <div className="tile__side">
          <span className="section text-accent">
            {item.distanceKm.toFixed(1)} {S.kmShort}
          </span>
          <span className="caption">{S.orderAway}</span>
        </div>
      </div>
      <OrderMeta order={order} />
      {order.comment && <p className="caption on-dark">{order.comment}</p>}
    </button>
  );
}

/** "Malibu, oq · 01A123BC". */
export const carLine = (d) => (d ? `${d.carModel}, ${d.carColor} · ${d.plateNumber}` : '');

/** Yo'lovchilar ro'yxatidagi e'lon. */
export function RideTile({ ride, onClick }) {
  return (
    <button type="button" className="tile" onClick={onClick}>
      <RouteBlock from={ride.fromLabel} to={ride.toLabel} />
      <RideMeta ride={ride} />
      {ride.driver && (
        <div className="tile__driver caption">
          <Car size={18} />
          <span>
            {ride.driver.name} · {carLine(ride.driver)}
          </span>
        </div>
      )}
    </button>
  );
}
