// Splash: qora fon, laym logotip. Sessiya aniqlanishini kutadi; xato bo'lsa qayta urinish.
import { CarTaxiFront } from 'lucide-react';
import { ErrorView, LoadingView } from '../components/ui.jsx';
import { useSession } from '../state/session.jsx';
import { S } from '../strings.js';

export default function SplashScreen() {
  const { status, retry } = useSession();
  return (
    <main className="screen screen--dark splash">
      {status === 'failure' ? (
        <ErrorView onRetry={retry} />
      ) : (
        <>
          <div className="splash__center">
            <div className="splash__logo">
              <CarTaxiFront size={40} />
            </div>
            <h1 className="greeting on-dark">{S.appName}</h1>
            <p className="caption">{S.appTagline}</p>
          </div>
          <LoadingView message={S.splashLoading} />
        </>
      )}
    </main>
  );
}
