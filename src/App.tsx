import { useTranslation } from 'react-i18next';
import { Navigate, Route, Routes } from 'react-router';
import { ACCESS_REQUIRED, ApiError } from './api/client';
import { errorText } from './lib/errors';
import { useMe } from './api/hooks';
import { AppShell } from './components/AppShell';
import { LoginPage } from './components/LoginPage';
import { SignInAgain } from './components/SignInAgain';
import { ScrollToTop } from './components/ScrollToTop';
import { SubmitFadeProvider } from './components/SubmitFade';
import { SgSpinner } from './components/sgraffito/Ornaments';
import { Crossroads } from './pages/Crossroads';
import { MyTrip } from './pages/MyTrip';
import { Questionnaire } from './pages/Questionnaire';
import { ManagerLayout } from './pages/manager/ManagerLayout';
import { Overview } from './pages/manager/Overview';
import { Employees } from './pages/manager/Employees';
import { Attendees } from './pages/manager/Attendees';
import { Activities } from './pages/manager/Activities';
import { Accommodation } from './pages/manager/Accommodation';
import { Kitchen } from './pages/manager/Kitchen';
import { Shopping } from './pages/manager/Shopping';
import { Transport } from './pages/manager/Transport';

export function App() {
  const { t } = useTranslation();
  const me = useMe();
  if (me.isPending) return <SgSpinner label={t('common.loading')} />;
  if (me.error instanceof ApiError && me.error.status === 401) return me.error.code === ACCESS_REQUIRED ? <SignInAgain /> : <LoginPage />;
  if (!me.data) return <div className="p-5 text-center">{errorText(t, me.error)}</div>;
  const user = me.data;
  return (
    <AppShell me={user}>
      <ScrollToTop />
      <SubmitFadeProvider>
      <Routes>
        {/* After sign-in, on every visit: the crossroads (questionnaire or My trip, and the organisers' door). */}
        <Route index element={<Crossroads />} />
        <Route path="questionnaire" element={<Questionnaire />} />
        <Route path="my-trip" element={<MyTrip />} />
        {user.isManager && (
          <Route path="manager" element={<ManagerLayout />}>
            <Route index element={<Overview />} />
            <Route path="invitations" element={<Employees />} />
            <Route path="kitchen" element={<Kitchen />} />
            <Route path="shopping" element={<Shopping />} />
            <Route path="attendees" element={<Attendees />} />
            <Route path="transport" element={<Transport />} />
            <Route path="accommodation" element={<Accommodation />} />
            <Route path="activities" element={<Activities />} />
          </Route>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </SubmitFadeProvider>
    </AppShell>
  );
}

