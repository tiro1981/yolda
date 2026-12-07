// Yo'nalish tanlash: to'liq ekran xarita, manzil qidiruvi, "Qayerdan/Qayerga" maydonlari va marshrut.
// Panel tepasida "Aniq / Erkin" almashtirgich: erkin rejimda manzil belgilanmaydi.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleDot, Compass, Flag, MapPin, Search } from 'lucide-react';
import AppMap from '../components/AppMap.jsx';
import { PillButton, RoundNavButton, Spinner } from '../components/ui.jsx';
import { MapConfig, RouteServiceConfig } from '../config.js';
import { setDriverRoute } from '../lib/api.js';
import { routeSummary, samePoint } from '../lib/format.js';
import { reverseGeocode, route as fetchRoute, searchPlaces } from '../lib/geo.js';
import { currentPosition } from '../state/location.jsx';
import { usePresence } from '../state/presence.jsx';
import { useSession } from '../state/session.jsx';
import { S } from '../strings.js';

function initialDraft(existing) {
  const base = { from: null, to: null, fromLabel: null, toLabel: null, path: null, mode: 'fixed', active: 'from' };
  if (existing?.free) return { ...base, mode: 'free' };
  if (existing) {
    return {
      ...base,
      from: existing.from,
      to: existing.to,
      fromLabel: existing.fromLabel,
      toLabel: existing.toLabel,
      path: {
        points: existing.path,
        distanceMeters: existing.distanceMeters,
        durationSeconds: existing.durationSeconds,
        isApproximate: false,
      },
      active: 'to',
    };
  }
  return base;
}

function PointField({ label, value, icon: Icon, active, onClick }) {
  return (
    <button type="button" className={`point-field${active ? ' is-active' : ''}`} onClick={onClick}>
      <Icon size={20} className="text-accent" />
      <span className="point-field__text">
        <span className="caption">{label}</span>
        <span className={value ? 'section on-dark ellipsis' : 'body muted ellipsis'}>
          {value || S.routePickHint}
        </span>
      </span>
    </button>
  );
}

export default function RoutePickerScreen() {
  const navigate = useNavigate();
  const { uid, profile } = useSession();
  const presence = usePresence();
  const [draft, setDraft] = useState(() => initialDraft(profile?.route));
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [routing, setRouting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const routeReq = useRef(0);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const isFree = draft.mode === 'free';

  const labelPoint = useCallback(async (field, position) => {
    const name = await reverseGeocode(position);
    if (!name) return;
    setDraft((d) => {
      // Foydalanuvchi bu orada nuqtani o'zgartirmagan bo'lsagina nom qo'yiladi.
      if (field === 'from' && samePoint(d.from, position)) return { ...d, fromLabel: name };
      if (field === 'to' && samePoint(d.to, position)) return { ...d, toLabel: name };
      return d;
    });
  }, []);

  const recompute = useCallback(async (from, to) => {
    if (!from || !to) return;
    const req = ++routeReq.current;
    setRouting(true);
    setDraft((d) => ({ ...d, path: null }));
    const path = await fetchRoute(from, to);
    if (req !== routeReq.current) return;
    setDraft((d) => ({ ...d, path }));
    setRouting(false);
  }, []);

  // Yangi yo'nalish: start — haydovchining joriy joylashuvi, keyin manzil tanlanadi.
  useEffect(() => {
    if (draftRef.current.from) return;
    let alive = true;
    (async () => {
      try {
        const position = presence.position || (await currentPosition());
        if (!alive || draftRef.current.from) return;
        setDraft((d) => ({ ...d, from: position, fromLabel: S.routeCurrentLocation, active: 'to' }));
        labelPoint('from', position);
      } catch (e) {
        console.warn('Joriy joylashuv olinmadi:', e);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPoint = (position, label) => {
    const d = draftRef.current;
    if (d.mode === 'free') return;
    const field = d.active;
    const placeholder = label || S.routePoint;
    const next =
      field === 'from'
        ? { ...d, from: position, fromLabel: placeholder, active: 'to' }
        : { ...d, to: position, toLabel: placeholder };
    setDraft(next);
    setSaveFailed(false);
    recompute(next.from, next.to);
    if (!label) labelPoint(field, position);
  };

  // Qidiruv: yozish to'xtagach 500 ms dan so'ng.
  useEffect(() => {
    const text = query.trim();
    if (text.length < RouteServiceConfig.searchMinChars) {
      setResults(null);
      setSearching(false);
      return undefined;
    }
    let alive = true;
    const t = setTimeout(async () => {
      setSearching(true);
      const d = draftRef.current;
      const list = await searchPlaces(text, d.from || d.to || MapConfig.fallback);
      if (!alive) return;
      setResults(list);
      setSearching(false);
    }, RouteServiceConfig.searchDebounceMs);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query]);

  const pick = (place) => {
    setQuery('');
    setResults(null);
    setPoint(place.position, place.label);
  };

  const canSave = !saving && (isFree || (draft.from && draft.to && draft.path && !routing));

  const save = async () => {
    if (!canSave) return;
    const d = draftRef.current;
    const route = isFree
      ? { free: true }
      : {
          from: d.from,
          to: d.to,
          fromLabel: d.fromLabel || S.routePoint,
          toLabel: d.toLabel || S.routePoint,
          path: d.path.points,
          distanceMeters: d.path.distanceMeters,
          durationSeconds: d.path.durationSeconds,
        };
    setSaving(true);
    setSaveFailed(false);
    try {
      await setDriverRoute(uid, route);
      navigate(-1);
    } catch (e) {
      console.warn("Yo'nalish saqlanmadi:", e);
      setSaving(false);
      setSaveFailed(true);
    }
  };

  const from = isFree ? null : draft.from;
  const to = isFree ? null : draft.to;
  const path = isFree ? null : draft.path;

  let status = S.routePickHint;
  if (routing) status = S.routeCalculating;
  else if (path) {
    const summary = routeSummary(path.distanceMeters, path.durationSeconds);
    status = path.isApproximate ? `${summary} · ${S.routeApproximate}` : summary;
  }

  return (
    <main className="screen screen--dark full-map">
      <AppMap
        center={from || to || draft.from || MapConfig.fallback}
        padBottom={370}
        padTop={100}
        polyline={path?.points || []}
        fitPoints={path?.points || [from, to].filter(Boolean)}
        onTap={(p) => setPoint(p)}
        markers={[
          ...(from ? [{ id: 'from', position: from, title: draft.fromLabel, kind: 'start' }] : []),
          ...(to ? [{ id: 'to', position: to, title: draft.toLabel, kind: 'finish' }] : []),
        ]}
      />
      <div className="map-top pad">
        <div className="row gap-sm">
          <RoundNavButton onClick={() => navigate(-1)} />
          {!isFree && (
            <div className="search">
              <Search size={20} className="muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={S.routeSearchHint}
                enterKeyHint="search"
              />
              {searching && <Spinner dark size={20} />}
            </div>
          )}
        </div>
        {results && !isFree && (
          <div className="search-results">
            {results.length === 0 ? (
              <p className="body" style={{ padding: 16 }}>
                {S.routeNoResults}
              </p>
            ) : (
              results.map((place, i) => (
                <button key={i} type="button" onClick={() => pick(place)}>
                  <MapPin size={22} />
                  <span>
                    <span className="section">{place.label}</span>
                    {place.detail && <span className="caption ellipsis">{place.detail}</span>}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <section className="route-panel">
        <h2 className="title on-dark">{S.routeTitle}</h2>
        <div className="mode-switch" role="tablist">
          {[
            ['fixed', S.routeModeFixed],
            ['free', S.routeModeFree],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={draft.mode === value}
              className={draft.mode === value ? 'is-selected' : ''}
              onClick={() => {
                setDraft((d) => ({ ...d, mode: value }));
                setSaveFailed(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {isFree ? (
          <div className="row start gap-sm">
            <Compass size={20} className="text-accent" style={{ flexShrink: 0 }} />
            <p className="body on-dark">{S.routeFreeBody}</p>
          </div>
        ) : (
          <div className="stack-xs">
            <PointField
              label={S.routeFrom}
              value={draft.fromLabel}
              icon={CircleDot}
              active={draft.active === 'from'}
              onClick={() => setDraft((d) => ({ ...d, active: 'from' }))}
            />
            <PointField
              label={S.routeTo}
              value={draft.toLabel}
              icon={Flag}
              active={draft.active === 'to'}
              onClick={() => setDraft((d) => ({ ...d, active: 'to' }))}
            />
          </div>
        )}
        {(saveFailed || !isFree) && (
          <p className={saveFailed ? 'caption text-error' : 'body text-accent'}>
            {saveFailed ? S.routeSaveError : status}
          </p>
        )}
        <PillButton label={S.routeSave} loading={saving} disabled={!canSave} onClick={save} />
      </section>
    </main>
  );
}
