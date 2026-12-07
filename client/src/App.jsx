import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from './auth';
import Shell from './components/Shell';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import NewTrip from './pages/NewTrip';
import Trip from './pages/Trip';
import Explore from './pages/Explore';
import Join from './pages/Join';
import Vendor from './pages/Vendor';
import Admin from './pages/Admin';
import Places from './pages/Places';
import PlaceDetail from './pages/PlaceDetail';
import Credits from './pages/Credits';
import { Link } from 'react-router-dom';

const Landing = lazy(() => import('./pages/Landing'));

function Splash() {
  return <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}><div className="spinner" aria-label="Loading" /></div>;
}

function Protected({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Splash />;
  if (!user && loc.pathname === '/') return <Suspense fallback={<Splash />}><Landing /></Suspense>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, ready } = useAuth();
  const [params] = useSearchParams();
  if (!ready) return <Splash />;
  if (user) return <Navigate to={params.get('next') || '/'} replace />;
  return children;
}

function Role({ allow, children }) {
  const { user } = useAuth();
  return allow.includes(user.role) ? children : <Navigate to="/" replace />;
}

function Home() {
  const { user } = useAuth();
  if (user.role === 'vendor') return <Navigate to="/vendor" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <Dashboard />;
}

function NotFound() {
  return <div className="panel empty" style={{ margin: '15vh auto', maxWidth: 480 }}><h3>That page isn&rsquo;t on the map</h3><p>The link may be old or mistyped.</p><Link to="/" className="btn btn-ink">Go home</Link></div>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Auth /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Auth initialMode="register" /></PublicOnly>} />
      <Route path="/join/:code" element={<Join />} />
      <Route path="/credits" element={<Credits />} />
      <Route path="/welcome" element={<Suspense fallback={<Splash />}><Landing /></Suspense>} />
      <Route element={<Protected><Shell /></Protected>}>
        <Route index element={<Home />} />
        <Route path="trips/new" element={<Role allow={['traveller']}><NewTrip /></Role>} />
        <Route path="trips/:id" element={<Role allow={['traveller']}><Trip /></Role>} />
        <Route path="places" element={<Places />} />
        <Route path="places/:key" element={<PlaceDetail />} />
        <Route path="explore" element={<Explore />} />
        <Route path="vendor" element={<Role allow={['vendor']}><Vendor /></Role>} />
        <Route path="admin" element={<Role allow={['admin']}><Admin /></Role>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
