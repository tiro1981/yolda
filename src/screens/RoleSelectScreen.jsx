// Rol tanlash: tanlov bilan darhol Supabase'ga anonim kiriladi, router keyingi bosqichga o'tkazadi.
import { ArrowRight, CarTaxiFront, MapPinned } from 'lucide-react';
import { ScreenHeader } from '../components/ui.jsx';
import { useSession } from '../state/session.jsx';
import { useToast } from '../state/toast.jsx';
import { S } from '../strings.js';

function RoleCard({ icon: Icon, title, subtitle, dark, disabled, onClick }) {
  return (
    <button
      type="button"
      className={`role-card${dark ? ' role-card--dark' : ''}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="role-card__top">
        <span className="role-card__icon">
          <Icon size={24} />
        </span>
        <ArrowRight size={24} />
      </span>
      <span className="title">{title}</span>
      <span className="caption">{subtitle}</span>
    </button>
  );
}

export default function RoleSelectScreen() {
  const { enterWithRole, busy } = useSession();
  const toast = useToast();

  const select = async (role) => {
    const error = await enterWithRole(role);
    if (error) toast(error);
  };

  return (
    <main className="screen scroll pad">
      <div style={{ height: 24 }} />
      <ScreenHeader title={S.roleTitle} subtitle={S.roleSubtitle} />
      <div style={{ height: 32 }} />
      {busy && <div className="progress-bar" />}
      <div className="stack-md">
        <RoleCard
          icon={MapPinned}
          title={S.rolePassenger}
          subtitle={S.rolePassengerHint}
          disabled={busy}
          onClick={() => select('passenger')}
        />
        <RoleCard
          icon={CarTaxiFront}
          title={S.roleDriver}
          subtitle={S.roleDriverHint}
          dark
          disabled={busy}
          onClick={() => select('driver')}
        />
      </div>
    </main>
  );
}
