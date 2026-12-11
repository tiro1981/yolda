// Taksometr: yurilgan yo'l (GPS) × haydovchi belgilagan 1 km narxi.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, Pencil, Plus } from 'lucide-react';
import PriceSheet from '../components/PriceSheet.jsx';
import { Card, ConfirmDialog, PillButton, PulsingDot, RoundNavButton, Sheet } from '../components/ui.jsx';
import { useNow } from '../hooks/useNow.js';
import { duration, priceSum } from '../lib/format.js';
import { tripFare, tripKm } from '../lib/meter.js';
import { useMeter } from '../state/meter.jsx';
import { S } from '../strings.js';

const SIGNAL_TEXT = { searching: S.meterSearching, weak: S.meterWeak, ok: S.meterRunning };

export default function MeterScreen() {
  const navigate = useNavigate();
  const { rate, setRate, trip, running, signal, error, start, finish, reset } = useMeter();
  const now = useNow(1000);
  const [rateOpen, setRateOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const caption = running ? SIGNAL_TEXT[signal] : trip ? S.meterDone : S.meterReady;
  const elapsed = trip ? Math.max(0, (trip.endedAt ?? now) - trip.startedAt) : 0;
  const shownRate = trip ? trip.ratePerKm : rate;

  return (
    <main className="screen scroll pad stack-md">
      <div className="row gap-md">
        <RoundNavButton onClick={() => navigate('/driver')} />
        <h1 className="title">{S.meterTitle}</h1>
      </div>

      <Card tone={running ? 'accent' : 'dark'} large>
        <div className="row gap-xs" aria-live="polite">
          <PulsingDot color={running ? 'var(--dark)' : 'var(--muted)'} animate={running} />
          <span className={`caption${running ? ' on-accent' : ''}`}>{caption}</span>
        </div>
        <div className={`greeting${running ? '' : ' on-dark'}`} style={{ marginTop: 20 }}>
          {priceSum(trip ? tripFare(trip) : 0)}
        </div>
        {shownRate != null && (
          <p className={`caption${running ? ' on-accent' : ''}`} style={{ marginTop: 8 }}>
            {(trip ? tripKm(trip) : 0).toFixed(2)} {S.kmShort} × {priceSum(shownRate)}
          </p>
        )}
      </Card>

      <div className="grid-2">
        <Card tone="dark">
          <span className="caption">{S.meterDistance}</span>
          <div className="stat-small text-accent">
            {(trip ? tripKm(trip) : 0).toFixed(2)} {S.kmShort}
          </div>
        </Card>
        <Card tone="surface">
          <span className="caption">{S.meterTime}</span>
          <div className="stat-small">{duration(elapsed)}</div>
        </Card>
      </div>

      {running && error && <p className="caption text-error">{error.message}</p>}

      {!running && (
        <Card tone={rate == null ? 'accent' : 'surface'} onClick={() => setRateOpen(true)}>
          <div className="row gap-sm">
            <Banknote size={24} />
            <div className="grow">
              <span className={`caption${rate == null ? ' on-accent' : ''}`}>{S.meterRate}</span>
              <div className="section">{rate == null ? S.priceSet : priceSum(rate)}</div>
            </div>
            {rate == null ? <Plus size={24} /> : <Pencil size={22} className="muted" />}
          </div>
        </Card>
      )}

      {running ? (
        <PillButton label={S.meterFinish} variant="dark" onClick={() => setConfirm(true)} />
      ) : trip ? (
        <PillButton label={S.meterNew} variant="dark" onClick={reset} />
      ) : (
        <PillButton label={S.meterStart} variant="dark" trailingArrow disabled={rate == null} onClick={start} />
      )}
      <p className="caption">{S.meterHint}</p>

      <ConfirmDialog
        open={confirm}
        title={S.meterFinishTitle}
        body={S.meterFinishBody}
        cancelLabel={S.meterContinue}
        confirmLabel={S.meterFinish}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          finish();
        }}
      />
      <Sheet open={rateOpen} light onClose={() => setRateOpen(false)}>
        <PriceSheet
          title={S.meterRate}
          body={S.meterRateBody}
          placeholder={S.meterRateHint}
          initial={rate}
          onSave={setRate}
          onClose={() => setRateOpen(false)}
        />
      </Sheet>
    </main>
  );
}
