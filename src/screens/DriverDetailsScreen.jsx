// Yo'lovchi ko'radigan haydovchi profili: ism, holat, masofa/vaqt, narx, mashina, yo'nalish va xaritadagi joyi.
// Ma'lumot real vaqt ro'yxatidan yangilanadi.
import { useLocation as useRouterLocation, useNavigate, useParams } from 'react-router-dom';
import { Banknote, CarTaxiFront } from 'lucide-react';
import AppMap from '../components/AppMap.jsx';
import { AvatarCircle, Card, LoadingView, PulsingDot, RoundNavButton } from '../components/ui.jsx';
import { NearbyConfig } from '../config.js';
import { useNearbyDrivers } from '../hooks/data.js';
import { priceSum } from '../lib/format.js';
import { S } from '../strings.js';

function InfoLine({ label, value }) {
  return (
    <div className="info-line">
      <span className="caption">{label}</span>
      <span className="body on-dark">{value}</span>
    </div>
  );
}

export default function DriverDetailsScreen() {
  const { uid } = useParams();
  const navigate = useNavigate();
  const { state } = useRouterLocation();
  const radius = state?.radius ?? NearbyConfig.defaultRadiusKm;
  const { drivers } = useNearbyDrivers(radius);
  const item = drivers?.find((x) => x.driver.uid === uid) ?? null;
  const gone = drivers != null && !item;
  const d = item?.driver;

  return (
    <main className="screen screen--dark scroll pad stack-md">
      <div className="row gap-md">
        <RoundNavButton onClick={() => navigate(-1)} />
        <h1 className="title on-dark">{S.driverDetailsTitle}</h1>
      </div>
      <div style={{ height: 8 }} />
      {drivers == null ? (
        <LoadingView />
      ) : gone ? (
        <p className="body on-dark">{S.driverDetailsGone}</p>
      ) : (
        <>
          <div className="row gap-md">
            <AvatarCircle name={d.name} size={72} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="greeting on-dark ellipsis">{d.name}</div>
              <div className="row gap-xs">
                <PulsingDot />
                <span className="body text-accent">{S.driverDetailsOnline}</span>
              </div>
            </div>
          </div>
          <div className="grid-2">
            <Card tone="dark" className="card--bordered">
              <div className="stat-small text-accent">
                {item.distanceKm.toFixed(1)} {S.kmShort}
              </div>
              <span className="caption">{S.driverDetailsAway}</span>
            </Card>
            <Card tone="dark" className="card--bordered">
              <div className="stat-small text-accent">
                {item.etaMinutes} {S.minShort}
              </div>
              <span className="caption">{S.driverDetailsEta}</span>
            </Card>
          </div>
          <Card tone="accent">
            <div className="row gap-sm">
              <div className="grow">
                <span className="caption on-accent">{S.priceLabel}</span>
                <div className={d.price == null ? 'section' : 'stat'}>
                  {d.price == null ? S.priceNotSet : priceSum(d.price)}
                </div>
                {d.price != null && <span className="caption on-accent">{S.driverDetailsPriceNote}</span>}
              </div>
              <Banknote size={32} />
            </div>
          </Card>
          <Card tone="elevated">
            <div className="row gap-xs">
              <CarTaxiFront size={24} className="text-accent" />
              <span className="section on-dark grow">{S.driverDetailsCar}</span>
              <span className="plate plate--accent">{d.plateNumber}</span>
            </div>
            <div style={{ height: 12 }} />
            <InfoLine label={S.driverDetailsModel} value={d.carModel} />
            <InfoLine label={S.driverDetailsColor} value={d.carColor} />
            <InfoLine label={S.driverDetailsPlate} value={d.plateNumber} />
            <InfoLine label={S.driverDetailsRoute} value={d.routeLabel || S.directionsNotSet} />
          </Card>
          <div className="mini-map">
            <AppMap
              center={d.position}
              interactive={false}
              markers={[
                {
                  id: d.uid,
                  position: d.position,
                  title: d.name,
                  subtitle: `${d.carModel} · ${d.plateNumber}`,
                },
              ]}
            />
          </div>
        </>
      )}
    </main>
  );
}
