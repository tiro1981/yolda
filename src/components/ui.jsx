// Umumiy UI bo'laklari: tugmalar, kartochkalar, avatar, holat ko'rinishlari, pastki oyna, maydonlar.
import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, Inbox, Minus, Plus } from 'lucide-react';
import { NearbyConfig } from '../config.js';
import { formatLocalPhone, initials } from '../lib/format.js';
import { S } from '../strings.js';

export function Spinner({ dark = false, size = 22 }) {
  return (
    <span
      className={`spinner${dark ? ' spinner--dark' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden
    />
  );
}

/**
 * Pill tugma. variant: accent | dark | light | ghost.
 */
export function PillButton({
  label,
  onClick,
  variant = 'accent',
  icon: Icon,
  trailingArrow = false,
  loading = false,
  disabled = false,
  small = false,
  type = 'button',
}) {
  const off = disabled || loading;
  return (
    <button
      type={type}
      className={`pill pill--${variant}${small ? ' pill--small' : ''}`}
      onClick={off ? undefined : onClick}
      disabled={off}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <Spinner dark={variant === 'accent' || variant === 'light'} />
      ) : (
        <>
          {Icon && <Icon size={20} />}
          <span>{label}</span>
          {trailingArrow && (
            <span className="pill__arrow">
              <ArrowRight size={18} />
            </span>
          )}
        </>
      )}
    </button>
  );
}

/** Kartochka. tone: surface | dark | accent | elevated. */
export function Card({ tone = 'surface', large = false, onClick, className = '', children, ...rest }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`card card--${tone}${large ? ' card--large' : ''}${onClick ? ' card--tap' : ''} ${className}`}
      onClick={onClick}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function AvatarCircle({ name, size = 52, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      onClick={onClick}
      aria-label={name}
    >
      {initials(name)}
    </Tag>
  );
}

export function PulsingDot({ color = 'var(--accent)', animate = true }) {
  return (
    <span className={`pulse${animate ? ' pulse--on' : ''}`} style={{ '--dot': color }} aria-hidden>
      <span />
    </span>
  );
}

export function LoadingView({ message, onDark = true }) {
  return (
    <div className={`loading-view${onDark ? '' : ' loading-view--light'}`}>
      <Spinner />
      {message && <span>{message}</span>}
    </div>
  );
}

export function ErrorView({ message = S.genericError, onRetry }) {
  return (
    <div className="error-view">
      <p>{message}</p>
      {onRetry && <PillButton label={S.retry} onClick={onRetry} small />}
    </div>
  );
}

export function EmptyStateCard({ title, subtitle, icon: Icon = Inbox }) {
  return (
    <div className="empty-card">
      <Icon size={32} className="text-accent" />
      <div className="section on-dark">{title}</div>
      {subtitle && <div className="caption">{subtitle}</div>}
    </div>
  );
}

export function RoundNavButton({ onClick, label = S.back, icon: Icon = ArrowLeft, dark = false }) {
  return (
    <button
      type="button"
      className={`round-btn${dark ? ' round-btn--dark' : ''}`}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Icon size={24} />
    </button>
  );
}

export function ScreenHeader({ title, subtitle }) {
  return (
    <header className="screen-header">
      <h1 className="greeting">{title}</h1>
      {subtitle && <p className="body muted">{subtitle}</p>}
    </header>
  );
}

export function Field({ label, error, helper, children }) {
  return (
    <label className="field">
      {label && <span className="caption">{label}</span>}
      {children}
      {error ? (
        <span className="field__error">{error}</span>
      ) : (
        helper && <span className="field__helper">{helper}</span>
      )}
    </label>
  );
}

/** Matn maydoni: ixtiyoriy chap ikonka va o'ng qo'shimcha (masalan "so'm"). */
export function TextInput({ icon: Icon, suffix, error, multiline = false, ...props }) {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <div className={`input${error ? ' input--error' : ''}${props.disabled ? ' input--disabled' : ''}`}>
      {Icon && <Icon size={20} className="input__icon" />}
      <Tag {...props} rows={multiline ? 3 : undefined} />
      {suffix && <span className="input__suffix">{suffix}</span>}
    </div>
  );
}

/** +998 telefon maydoni: "90 123 45 67" maskasi. */
export function PhoneInput({ value, onChange, error, disabled }) {
  return (
    <div className={`input${error ? ' input--error' : ''}${disabled ? ' input--disabled' : ''}`}>
      <span className="input__prefix">+998</span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="90 123 45 67"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(formatLocalPhone(e.target.value))}
      />
    </div>
  );
}

export function SeatsStepper({ value, min, max, suffix, onChange, disabled }) {
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label="Kamaytirish"
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={20} />
      </button>
      <span className="section">
        {value} {suffix}
      </span>
      <button
        type="button"
        aria-label="Ko'paytirish"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={20} />
      </button>
    </div>
  );
}

export function RadiusSelector({ selectedKm, onSelect }) {
  return (
    <div className="radius">
      <span className="caption">{S.radiusLabel}</span>
      {NearbyConfig.radiusOptionsKm.map((km) => (
        <button
          key={km}
          type="button"
          className={`chip-pill${km === selectedKm ? ' is-selected' : ''}`}
          aria-pressed={km === selectedKm}
          onClick={() => onSelect(km)}
        >
          {km} {S.kmShort}
        </button>
      ))}
    </div>
  );
}

/** Laym CTA: sarlavha, izoh va o'ngda qora doirada strelka. */
export function AccentCtaCard({ title, subtitle, onClick }) {
  return (
    <button type="button" className="cta" onClick={onClick} disabled={!onClick}>
      <span className="cta__text">
        <span className="section">{title}</span>
        {subtitle && <span className="caption on-accent">{subtitle}</span>}
      </span>
      <span className="cta__arrow">
        <ArrowRight size={22} />
      </span>
    </button>
  );
}

/** Pastki oyna (bottom sheet). Esc yoki fonga bosish — yopadi. */
export function Sheet({ open, onClose, light = false, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-layer" role="dialog" aria-modal="true">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet${light ? ' sheet--light' : ''}`}>{children}</div>
    </div>
  );
}

export function ConfirmDialog({ open, title, body, cancelLabel, confirmLabel, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="sheet-layer sheet-layer--center" role="alertdialog" aria-modal="true">
      <div className="sheet-backdrop" onClick={onCancel} />
      <div className="dialog">
        <h2 className="title">{title}</h2>
        <p className="body">{body}</p>
        <div className="dialog__actions">
          <button type="button" className="text-btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="text-btn text-btn--danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
