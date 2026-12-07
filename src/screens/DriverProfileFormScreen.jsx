// Haydovchi birinchi kirganda profil formasi: ism, mashina modeli, rangi, davlat raqami va telefon.
import { useState } from 'react';
import { DriverProfileConfig as C } from '../config.js';
import { createDriverProfile } from '../lib/api.js';
import { isPhoneComplete, localFromE164, toE164 } from '../lib/format.js';
import { Field, PhoneInput, PillButton, ScreenHeader, TextInput } from '../components/ui.jsx';
import { useSession } from '../state/session.jsx';
import { useToast } from '../state/toast.jsx';
import { S } from '../strings.js';

export default function DriverProfileFormScreen() {
  const { uid, contactPhone, saveContactPhone, signOut } = useSession();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', carModel: '', carColor: '', plate: '' });
  const [phone, setPhone] = useState(() => localFromE164(contactPhone));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = S.errFieldRequired;
    if (!form.carModel.trim()) e.carModel = S.errFieldRequired;
    if (!form.carColor.trim()) e.carColor = S.errFieldRequired;
    const compact = form.plate.replace(/\s/g, '');
    if (!compact) e.plate = S.errFieldRequired;
    else if (compact.length < C.plateMinLength) e.plate = S.errPlateInvalid;
    if (!isPhoneComplete(phone)) e.phone = S.errPhoneInvalid;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate() || !uid) return;
    setSaving(true);
    try {
      await saveContactPhone(toE164(phone));
      await createDriverProfile(uid, {
        name: form.name.trim(),
        carModel: form.carModel.trim(),
        carColor: form.carColor.trim(),
        plateNumber: form.plate.trim().replace(/\s+/g, ' '),
      });
      // Saqlangach sessiya real vaqtda yangilanadi va router bosh sahifaga o'tkazadi.
    } catch (e) {
      console.warn('Profil saqlanmadi:', e);
      toast(S.genericError);
      setSaving(false);
    }
  };

  return (
    <main className="screen">
      <form className="form-layout" onSubmit={submit} noValidate>
        <div className="app-bar">
          <span />
          <button type="button" className="text-btn" disabled={saving} onClick={signOut}>
            {S.signOut}
          </button>
        </div>
        <div className="scroll pad-x stack-md">
          <ScreenHeader title={S.driverProfileTitle} subtitle={S.driverProfileSubtitle} />
          <Field label={S.fieldName} error={errors.name}>
            <TextInput
              value={form.name}
              onChange={set('name')}
              placeholder={S.fieldNameHint}
              maxLength={C.nameMaxLength}
              autoComplete="given-name"
              autoCapitalize="words"
              disabled={saving}
              error={errors.name}
            />
          </Field>
          <Field label={S.fieldCarModel} error={errors.carModel}>
            <TextInput
              value={form.carModel}
              onChange={set('carModel')}
              placeholder={S.fieldCarModelHint}
              maxLength={C.carFieldMaxLength}
              autoCapitalize="words"
              disabled={saving}
              error={errors.carModel}
            />
          </Field>
          <Field label={S.fieldCarColor} error={errors.carColor}>
            <TextInput
              value={form.carColor}
              onChange={set('carColor')}
              placeholder={S.fieldCarColorHint}
              maxLength={C.carFieldMaxLength}
              disabled={saving}
              error={errors.carColor}
            />
          </Field>
          <Field label={S.fieldPlate} error={errors.plate}>
            <TextInput
              value={form.plate}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  plate: e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, C.plateMaxLength),
                }))
              }
              placeholder={S.fieldPlateHint}
              autoCapitalize="characters"
              disabled={saving}
              error={errors.plate}
            />
          </Field>
          <Field label={S.contactPhoneLabel} error={errors.phone} helper={S.driverPhoneNote}>
            <PhoneInput value={phone} onChange={setPhone} disabled={saving} error={errors.phone} />
          </Field>
        </div>
        <div className="pad">
          <PillButton type="submit" label={S.saveProfile} trailingArrow loading={saving} />
        </div>
      </form>
    </main>
  );
}
