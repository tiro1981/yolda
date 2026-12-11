// Narx kiritish oynasi (Sheet ichida): haydovchining umumiy narxi va 1 km narxi uchun.
import { useState } from 'react';
import { PriceConfig } from '../config.js';
import { digitsOnly } from '../lib/format.js';
import { S } from '../strings.js';
import { PillButton, TextInput } from './ui.jsx';

/** onSave(price | null) — null narxni olib tashlaydi; xato bersa oyna ochiq qoladi. */
export default function PriceSheet({ title, body, placeholder = S.priceHint, initial, onSave, onClose }) {
  const [value, setValue] = useState(initial == null ? '' : String(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async (price) => {
    setSaving(true);
    setError(null);
    try {
      await onSave(price);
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
        <h2 className="title">{title}</h2>
        <p className="body muted" style={{ marginTop: 4 }}>
          {body}
        </p>
      </div>
      <TextInput
        className="title"
        inputMode="numeric"
        autoFocus
        aria-label={title}
        value={value}
        onChange={(e) => setValue(digitsOnly(e.target.value).slice(0, PriceConfig.maxDigits))}
        placeholder={placeholder}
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
