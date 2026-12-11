import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, Protected } from './auth.jsx';
import AuthPage from './AuthPage.jsx';
import Dashboard from './Dashboard.jsx';
import EventEditor from './EventEditor.jsx';
import PublicEvent from './PublicEvent.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="/event/:slug" element={<PublicEvent />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/signup" element={<AuthPage key="signup" signup />} />
        <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
        <Route path="/events/new" element={<Protected><EventEditor key="new" /></Protected>} />
        <Route path="/events/:id" element={<Protected><EventEditor key="edit" /></Protected>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
);
