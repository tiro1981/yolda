// Ildiz: holat provayderlari, marshrutlar va sessiyaga qarab yo'naltirish (Flutter'dagi redirectFor).
import { Navigate, Outlet, Route, Routes, useLocation as useRouterLocation, useNavigate } from 'react-router-dom';
import { Home, ReceiptText, User } from 'lucide-react';
import { LocationProvider } from './state/location.jsx';
import { MeterProvider } from './state/meter.jsx';
import { PresenceProvider } from './state/presence.jsx';
import { SessionProvider, useSession } from './state/session.jsx';
import { SharingProvider } from './state/sharing.jsx';
import { ToastProvider } from './state/toast.jsx';
import { S } from './strings.js';
import SplashScreen from './screens/SplashScreen.jsx';
import RoleSelectScreen from './screens/RoleSelectScreen.jsx';
import DriverProfileFormScreen from './screens/DriverProfileFormScreen.jsx';
import DriverMapScreen from './screens/DriverMapScreen.jsx';
import DriverHomeScreen from './screens/DriverHomeScreen.jsx';
import RoutePickerScreen from './screens/RoutePickerScreen.jsx';
import MeterScreen from './screens/MeterScreen.jsx';
import RideFormScreen from './screens/RideFormScreen.jsx';
import DriverOrdersScreen from './screens/DriverOrdersScreen.jsx';
import PassengerHomeScreen from './screens/PassengerHomeScreen.jsx';
import DriverDetailsScreen from './screens/DriverDetailsScreen.jsx';
import PassengerOrdersScreen from './screens/PassengerOrdersScreen.jsx';
import OrderFormScreen from './screens/OrderFormScreen.jsx';
import ProfileScreen from './screens/ProfileScreen.jsx';
import SupportScreen from './screens/SupportScreen.jsx';

const TARGET = {
  loading: '/splash',
  failure: '/splash',
  needsRole: '/role',
  needsDriverProfile: '/driver-profile',
  driver: '/driver',
  passenger: '/passenger',
};

/** null — joriy joyda qolish. */
function redirectFor(status, path) {
  const target = TARGET[status];
  if (status === 'driver' && path.startsWith('/driver/')) return null;
  if (status === 'passenger' && path.startsWith('/passenger/')) return null;
  return path === target ? null : target;
}

function Gate() {
  const { status } = useSession();
  const { pathname } = useRouterLocation();
  const target = redirectFor(status, pathname);
  if (target) return <Navigate to={target} replace />;
  return <Outlet />;
}

/** Pastki 3 bo'limli menyu: Asosiy, Buyurtma, Profil. */
function TabShell({ base }) {
  const { pathname } = useRouterLocation();
  const navigate = useNavigate();
  const items = [
    { to: base, icon: Home, label: S.tabMain },
    { to: `${base}/orders`, icon: ReceiptText, label: S.tabOrders },
    { to: `${base}/account`, icon: User, label: S.tabProfile },
  ];
  return (
    <div className="tab-shell">
      <div className="tab-shell__body">
        <Outlet />
      </div>
      <nav className="bottom-nav" aria-label="Menyu">
        {items.map(({ to, icon: Icon, label }) => {
          const selected = pathname === to;
          return (
            <button
              key={to}
              type="button"
              className={`bottom-nav__item${selected ? ' is-selected' : ''}`}
              aria-current={selected ? 'page' : undefined}
              onClick={() => navigate(to)}
            >
              <Icon size={24} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SessionProvider>
        <LocationProvider>
          <PresenceProvider>
            <SharingProvider>
              <MeterProvider>
                <div className="phone-frame">
                  <Routes>
                    <Route element={<Gate />}>
                      <Route path="/splash" element={<SplashScreen />} />
                      <Route path="/role" element={<RoleSelectScreen />} />
                      <Route path="/driver-profile" element={<DriverProfileFormScreen />} />
                      <Route path="/driver/route" element={<RoutePickerScreen />} />
                      <Route path="/driver/map" element={<DriverMapScreen />} />
                      <Route path="/driver/meter" element={<MeterScreen />} />
                      <Route path="/driver/ride-new" element={<RideFormScreen />} />
                      <Route path="/passenger/order-new" element={<OrderFormScreen />} />
                      <Route path="/passenger/driver/:uid" element={<DriverDetailsScreen />} />
                      <Route path="/driver/support" element={<SupportScreen />} />
                      <Route path="/passenger/support" element={<SupportScreen />} />
                      <Route element={<TabShell base="/driver" />}>
                        <Route path="/driver" element={<DriverHomeScreen />} />
                        <Route path="/driver/orders" element={<DriverOrdersScreen />} />
                        <Route path="/driver/account" element={<ProfileScreen />} />
                      </Route>
                      <Route element={<TabShell base="/passenger" />}>
                        <Route path="/passenger" element={<PassengerHomeScreen />} />
                        <Route path="/passenger/orders" element={<PassengerOrdersScreen />} />
                        <Route path="/passenger/account" element={<ProfileScreen />} />
                      </Route>
                      <Route path="*" element={<Navigate to="/splash" replace />} />
                    </Route>
                  </Routes>
                </div>
              </MeterProvider>
            </SharingProvider>
          </PresenceProvider>
        </LocationProvider>
      </SessionProvider>
    </ToastProvider>
  );
}
