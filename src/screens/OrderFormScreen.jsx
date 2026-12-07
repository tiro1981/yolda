// Yo'lovchining yangi buyurtma formasi: qayerdan (joriy joylashuv nomi bilan to'ldiriladi), qayerga,
// yo'lovchilar soni, taklif narxi (ixtiyoriy), bog'lanish telefoni va izoh. Olib ketish nuqtasi — joriy joylashuv.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, CircleDot, Flag } from 'lucide-react';
import {
  Field,
  PhoneInput,
  PillButton,
  RoundNavButton,
  SeatsStepper,
  TextInput,
} from '../components/ui.jsx';
import { OrdersConfig, PriceConfig } from '../config.js';
import { createOrder } from '../lib/api.js';
import { digitsOnly, isPhoneComplete, localFromE164, toE164 } from '../lib/format.js';
import { reverseGeocode } from '../lib/geo.js';
import { useLocation } from '../state/location.jsx';
import { useSession } from '../state/session.jsx';
import { S } from '../strings.js';

export default function OrderFormScreen() {
  const navigate = useNavigate();
  const { contactPhone, saveContactPhone } = useSession();
  const location = useLocation();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [seats, setSeats] = useState(OrdersConfig.minSeats);
  const [price, setPrice] = useState('');
  const [phone, setPhone] = useState(() => localFromE164(contactPhone));
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const fromEdited = useRef(false);
  const labelled = useRef(false);

  // "Qayerdan" — joriy joylashuv nomi (foydalanuvchi o'zi yozmagan bo'lsa).
  useEffect(() => {
    const pos = location.position;
    if (!pos || labelled.current) return;
    labelled.current = true;
    if (!fromEdited.current) setFrom((v) => v || S.routeCurrentLocation);
    reverseGeocode(pos).then((name) => {
      if (name && !fromEdited.current) setFrom(name);
    });
  }, [location.position]);

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!from.trim()) e.from = S.errFieldRequired;
    if (!to.trim()) e.to = S.errFieldRequired;
    if (!isPhoneComplete(phone)) e.phone = S.errPhoneInvalid;
    setErrors(e);
    if (Object.keys(e).length) return;
    const pickup = location.position;
    if (!pickup) {
      setError(S.orderNeedLocation);
      return;
    }
    setSaving(true);
    setError(null);
    const e164 = toE164(phone);
    try {
      await saveContactPhone(e164);
      await createOrder(
        {
          fromLabel: from.trim(),
          toLabel: to.trim(),
          pickup,
          seats,
          price: price ? parseInt(price, 10) : null,
          comment: comment.trim() || null,
        },
        e164,
      );
      navigate(-1);
    } catch (err) {
      console.warn('Buyurtma yuborilmadi:', err);
      setSaving(false);
      setError(S.orderCreateError);
    }
  };

  return (
    <main className="screen">
      <form className="scroll pad stack-md" onSubmit={submit} noValidate>
        <div className="row">
          <RoundNavButton onClick={() => navigate(-1)} />
        </div>
        <h1 className="greeting">{S.orderNewTitle}</h1>
        <Field
          label={S.orderFrom}
          error={errors.from}
          helper={location.error && !location.position ? undefined : S.orderPickupNote}
        >
          <TextInput
            icon={CircleDot}
            value={from}
            onChange={(e) => {
              fromEdited.current = true;
              setFrom(e.target.value);
            }}
            placeholder={S.orderFromHint}
            maxLength={OrdersConfig.labelMaxLength}
            disabled={saving}
            error={errors.from}
          />
          {location.error && !location.position && (
            <span className="field__error">{location.error.message || S.orderNeedLocation}</span>
          )}
        </Field>
        <Field label={S.orderTo} error={errors.to}>
          <TextInput
            icon={Flag}
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder={S.orderToHint}
            maxLength={OrdersConfig.labelMaxLength}
            autoFocus
            disabled={saving}
            error={errors.to}
          />
        </Field>
        <Field label={S.orderSeats}>
          <SeatsStepper
            value={seats}
            min={OrdersConfig.minSeats}
            max={OrdersConfig.maxSeats}
            suffix={S.orderSeatsSuffix}
            onChange={setSeats}
            disabled={saving}
          />
        </Field>
        <Field label={S.orderPrice} helper={S.orderPriceOptional}>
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
        <Field label={S.contactPhoneLabel} error={errors.phone} helper={S.contactPhoneNote}>
          <PhoneInput value={phone} onChange={setPhone} disabled={saving} error={errors.phone} />
        </Field>
        <Field label={S.orderComment}>
          <TextInput
            multiline
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={S.orderCommentHint}
            maxLength={OrdersConfig.commentMaxLength}
            disabled={saving}
          />
        </Field>
        {error && <p className="caption text-error">{error}</p>}
        <PillButton type="submit" label={S.orderSubmit} trailingArrow loading={saving} />
      </form>
    </main>
  );
}
