// Haydovchining yangi e'lon formasi: qayerdan (joriy joy nomi bilan to'ldiriladi), qayerga,
// necha kishi oladi, jo'nash kuni va soati, narx (ixtiyoriy), telefon va izoh.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, CalendarDays, CircleDot, Clock, Flag } from 'lucide-react';
import {
  Field,
  PhoneInput,
  PillButton,
  RoundNavButton,
  SeatsStepper,
  TextInput,
} from '../components/ui.jsx';
import { OrdersConfig, PriceConfig, RidesConfig } from '../config.js';
import { createRide, RideError } from '../lib/api.js';
import {
  dayMonth,
  departure,
  digitsOnly,
  isPhoneComplete,
  localFromE164,
  startOfDay,
  toE164,
} from '../lib/format.js';
import { reverseGeocode } from '../lib/geo.js';
import { currentPosition } from '../state/location.jsx';
import { useSession } from '../state/session.jsx';
import { useToast } from '../state/toast.jsx';
import { S } from '../strings.js';

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export default function RideFormScreen() {
  const navigate = useNavigate();
  const toast = useToast();
  const { uid, contactPhone, saveContactPhone } = useSession();
  const today = startOfDay(new Date());
  const tomorrow = addDays(today, 1);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [seats, setSeats] = useState(RidesConfig.defaultSeats);
  const [day, setDay] = useState(today);
  const [time, setTime] = useState(''); // "HH:MM"
  const [price, setPrice] = useState('');
  const [phone, setPhone] = useState(() => localFromE164(contactPhone));
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const fromEdited = useRef(false);
  const dateInput = useRef(null);

  // "Qayerdan" — joriy joylashuvning nomi (haydovchi o'zi yozmagan bo'lsa).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const name = await reverseGeocode(await currentPosition());
        if (alive && name && !fromEdited.current) setFrom((v) => v || name);
      } catch (e) {
        console.warn('Joylashuv nomi olinmadi:', e);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const departAt = (() => {
    if (!time) return null;
    const [h, m] = time.split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  })();

  const isToday = day.getTime() === today.getTime();
  const isTomorrow = day.getTime() === tomorrow.getTime();

  const openPicker = (input) => {
    try {
      input.current?.showPicker();
    } catch {
      input.current?.focus();
    }
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!from.trim()) e.from = S.errFieldRequired;
    if (!to.trim()) e.to = S.errFieldRequired;
    if (!isPhoneComplete(phone)) e.phone = S.errPhoneInvalid;
    setErrors(e);
    if (!departAt) {
      setError(S.ridePickTime);
      return;
    }
    if (Object.keys(e).length) return;
    if (departAt < new Date()) {
      setError(S.rideErrTimePast);
      return;
    }
    setSaving(true);
    setError(null);
    const e164 = toE164(phone);
    try {
      await saveContactPhone(e164);
      await createRide({
        driverUid: uid,
        fromLabel: from.trim(),
        toLabel: to.trim(),
        departAt,
        seats,
        price: price ? parseInt(price, 10) : null,
        comment: comment.trim() || null,
        phone: e164,
      });
      toast(S.rideCreated);
      navigate(-1);
    } catch (err) {
      console.warn("E'lon joylanmadi:", err);
      setSaving(false);
      if (err instanceof RideError) {
        setError({ blocked: S.rideErrBlocked, limit: S.rideErrLimit, badTime: S.rideErrTimePast }[err.kind]);
      } else {
        setError(S.rideCreateError);
      }
    }
  };

  return (
    <main className="screen">
      <form className="scroll pad stack-md" onSubmit={submit} noValidate>
        <div className="row">
          <RoundNavButton onClick={() => navigate(-1)} />
        </div>
        <h1 className="greeting">{S.rideNewTitle}</h1>
        <Field label={S.rideFrom} error={errors.from}>
          <TextInput
            icon={CircleDot}
            value={from}
            onChange={(e) => {
              fromEdited.current = true;
              setFrom(e.target.value);
            }}
            placeholder={S.rideFromHint}
            maxLength={OrdersConfig.labelMaxLength}
            disabled={saving}
            error={errors.from}
          />
        </Field>
        <Field label={S.rideTo} error={errors.to}>
          <TextInput
            icon={Flag}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder={S.rideToHint}
            maxLength={OrdersConfig.labelMaxLength}
            disabled={saving}
            error={errors.to}
          />
        </Field>
        <Field label={S.rideSeats}>
          <SeatsStepper
            value={seats}
            min={RidesConfig.minSeats}
            max={RidesConfig.maxSeats}
            suffix={S.orderSeatsSuffix}
            onChange={setSeats}
            disabled={saving}
          />
        </Field>
        <div className="field">
          <span className="caption">{S.rideDepart}</span>
          <div className="row wrap gap-xs">
            <button type="button" className={`day-chip${isToday ? ' is-selected' : ''}`} disabled={saving} onClick={() => setDay(today)}>
              {S.today}
            </button>
            <button type="button" className={`day-chip${isTomorrow ? ' is-selected' : ''}`} disabled={saving} onClick={() => setDay(tomorrow)}>
              {S.tomorrow}
            </button>
            <button
              type="button"
              className={`day-chip${!isToday && !isTomorrow ? ' is-selected' : ''}`}
              disabled={saving}
              onClick={() => openPicker(dateInput)}
            >
              <CalendarDays size={18} />
              {isToday || isTomorrow ? S.rideDay : dayMonth(day)}
            </button>
            <input
              ref={dateInput}
              className="visually-hidden"
              type="date"
              tabIndex={-1}
              min={isoDay(today)}
              max={isoDay(addDays(today, RidesConfig.maxDaysAhead))}
              value={isoDay(day)}
              onChange={(e) => {
                const [y, m, d] = e.target.value.split('-').map(Number);
                if (y) setDay(new Date(y, m - 1, d));
              }}
            />
          </div>
          <label className="time-field">
            <Clock size={22} />
            <span className={departAt ? 'section grow' : 'body muted grow'}>
              {departAt ? departure(departAt) : S.ridePickTime}
            </span>
            <input
              type="time"
              value={time}
              disabled={saving}
              onChange={(e) => setTime(e.target.value)}
              aria-label={S.ridePickTime}
            />
          </label>
        </div>
        <Field label={S.ridePrice} helper={S.ridePriceOptional}>
          <TextInput
            icon={Banknote}
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(digitsOnly(e.target.value).slice(0, PriceConfig.maxDigits))}
            placeholder={S.priceHint}
            suffix={S.currencySum}
            disabled={saving}
          />
        </Field>
        <Field label={S.contactPhoneLabel} error={errors.phone} helper={S.ridePhoneNote}>
          <PhoneInput value={phone} onChange={setPhone} disabled={saving} error={errors.phone} />
        </Field>
        <Field label={S.orderComment}>
          <TextInput
            multiline
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={S.rideCommentHint}
            maxLength={OrdersConfig.commentMaxLength}
            disabled={saving}
          />
        </Field>
        {error && <p className="caption text-error">{error}</p>}
        <PillButton type="submit" label={S.rideSubmit} trailingArrow loading={saving} />
      </form>
    </main>
  );
}
