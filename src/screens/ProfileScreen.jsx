// "Profil" bo'limi (haydovchi va yo'lovchi uchun umumiy): ism, telefon, rol, chiqish;
// haydovchida qo'shimcha — yetkazib qo'yish narxi va mashina.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, ChevronRight, LogOut, MessageCircle, Pencil, Phone, Plus } from 'lucide-react';
import { AvatarCircle, Card, PillButton, Sheet, TextInput } from '../components/ui.jsx';
import { PriceConfig } from '../config.js';
import { useSupportMessages } from '../hooks/data.js';
import { setDriverPrice } from '../lib/api.js';
import { digitsOnly, prettyPhone, priceSum } from '../lib/format.js';
import { usePresence } from '../state/presence.jsx';
import { useSession } from '../state/session.jsx';
import { S } from '../strings.js';

function PriceSheet({ uid, initial, onClose }) {
  const [value, setValue] = useState(initial == null ? '' : String(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async (price) => {
    setSaving(true);
    setError(null);
    try {
      await setDriverPrice(uid, price);
      onClose();
    } catch (e) {
      console.warn('Narx saqlanmadi:', e);
      setSaving(false);
      setError(S.priceSaveError);
    }
  };

  const submit = (ev) => {
    ev.preventDefault();
    const price = parseInt(value, 10);
    if (!price || price <= 0) {
      setError(S.priceInvalid);
      return;
    }
    save(price);
  };

  return (
    <form className="stack-md" onSubmit={submit}>
      <div>
        <h2 className="title">{S.priceLabel}</h2>
        <p className="body muted" style={{ marginTop: 4 }}>
          {S.priceEmptyHint}
        </p>
      </div>
      <TextInput
        className="title"
        inputMode="numeric"
        autoFocus
        value={value}
        onChange={(e) => setValue(digitsOnly(e.target.value).slice(0, PriceConfig.maxDigits))}
        placeholder={S.priceHint}
        suffix={S.currencySum}
        disabled={saving}
        error={error}
      />
      {error && <span className="field__error">{error}</span>}
      <PillButton type="submit" label={S.priceSave} loading={saving} />
      {initial != null && (
        <PillButton label={S.priceRemove} variant="light" disabled={saving} onClick={() => save(null)} />
      )}
    </form>
  );
}

export default function ProfileScreen() {
  const { profile, role, uid, contactPhone, signOut } = useSession();
  const presence = usePresence();
  const navigate = useNavigate();
  const { unread } = useSupportMessages();
  const [priceOpen, setPriceOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const driver = role === 'driver' ? profile : null;
  const name = driver?.name || S.profilePassengerName;

  const leave = async () => {
    setLeaving(true);
    // Haydovchi chiqishdan oldin nofaol bo'ladi — yo'lovchilarga "arvoh" bo'lib ko'rinmasligi uchun.
    if (driver) await presence.goOffline();
    signOut();
  };

  return (
    <main className="screen scroll pad stack-md">
      <h1 className="greeting">{S.profileTitle}</h1>
      <div style={{ height: 8 }} />
      <Card tone="dark">
        <div className="row gap-md">
          <AvatarCircle name={name} size={72} />
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="title on-dark ellipsis">{name}</div>
            <div className="body text-accent">{driver ? S.roleDriver : S.rolePassenger}</div>
          </div>
        </div>
      </Card>
      <Card tone="surface">
        <div className="row gap-sm">
          <Phone size={24} />
          <div>
            <span className="caption">{S.profilePhone}</span>
            <div className="section">{contactPhone ? prettyPhone(contactPhone) : S.profilePhoneUnknown}</div>
          </div>
        </div>
      </Card>
      {driver && (
        <>
          <Card tone={driver.price == null ? 'accent' : 'dark'} onClick={() => setPriceOpen(true)}>
            <div className="row gap-sm">
              <Banknote size={24} className={driver.price == null ? '' : 'text-accent'} />
              <div className="grow">
                <span className={`caption${driver.price == null ? ' on-accent' : ''}`}>{S.priceLabel}</span>
                <div className={driver.price == null ? 'section' : 'title text-accent'}>
                  {driver.price == null ? S.priceSet : priceSum(driver.price)}
                </div>
              </div>
              {driver.price == null ? <Plus size={24} /> : <Pencil size={22} className="muted" />}
            </div>
          </Card>
          <Card tone="surface">
            <div className="row gap-sm">
              <div className="grow">
                <span className="caption">{S.yourCar}</span>
                <div className="section">
                  {driver.carModel} · {driver.carColor}
                </div>
              </div>
              <span className="plate plate--dark">{driver.plateNumber}</span>
            </div>
          </Card>
        </>
      )}
      <Card tone="dark" onClick={() => navigate(`/${role === 'driver' ? 'driver' : 'passenger'}/support`)}>
        <div className="row gap-sm">
          <MessageCircle size={24} className="text-accent" />
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="section on-dark">{S.supportTitle}</div>
            <span className="caption">{unread > 0 ? `${unread} ta ${S.supportNewReply}` : S.supportCardHint}</span>
          </div>
          {unread > 0 && <span className="count-badge">{unread}</span>}
          <ChevronRight size={22} className="muted" />
        </div>
      </Card>
      <div style={{ height: 8 }} />
      <PillButton label={S.signOut} icon={LogOut} variant="light" loading={leaving} onClick={leave} />
      <Sheet open={priceOpen} light onClose={() => setPriceOpen(false)}>
        {priceOpen && <PriceSheet uid={uid} initial={driver?.price ?? null} onClose={() => setPriceOpen(false)} />}
      </Sheet>
    </main>
  );
}
