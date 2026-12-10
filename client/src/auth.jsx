import { createContext, useContext, useState } from 'react';
import { Navigate } from 'react-router-dom';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  // Read from localStorage so a refresh keeps you logged in
  const [org, setOrg] = useState(() => JSON.parse(localStorage.getItem('org')));

  function login({ token, organization }) {
    localStorage.setItem('token', token);
    localStorage.setItem('org', JSON.stringify(organization));
    setOrg(organization);
  }
  function logout() {
    localStorage.clear();
    setOrg(null);
  }
  return <AuthContext.Provider value={{ org, login, logout }}>{children}</AuthContext.Provider>;
}

export function Protected({ children }) {
  return useAuth().org ? children : <Navigate to="/login" replace />;
}
