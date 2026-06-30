import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import QuizList from './pages/QuizList';
import QuizEditor from './pages/QuizEditor';
import JoinSession from './pages/JoinSession';
import PlaySession from './pages/PlaySession';
import Profile from './pages/Profile';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center min-h-screen"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
      <Route path="/join" element={<ProtectedRoute><JoinSession /></ProtectedRoute>} />
      <Route path="/join/:code" element={<ProtectedRoute><JoinSession /></ProtectedRoute>} />
      <Route path="/play/:id" element={<ProtectedRoute><PlaySession /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><QuizList /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/quiz/new" element={<ProtectedRoute><QuizEditor /></ProtectedRoute>} />
      <Route path="/quiz/:id" element={<ProtectedRoute><QuizEditor /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
