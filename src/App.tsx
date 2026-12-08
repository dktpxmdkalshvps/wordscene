import React from 'react';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';

function AuthenticatedApp() {
  const { ready, session } = useAuth();
  if (!ready) return <p role="status" className="p-8 text-center">로그인 확인 중…</p>;
  return <AppProvider key={session?.user.id ?? 'guest'}><AppShell /></AppProvider>;
}

export default function App() {
  return (
    <AuthProvider><AuthenticatedApp /></AuthProvider>
  );
}

