import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => authService.getToken());
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    authService.logout();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    // Validar token inicial
    const storedToken = authService.getToken();
    const storedUser = authService.getCurrentUser();

    if (storedToken && storedUser) {
      if (authService.isTokenExpired(storedToken)) {
        logout();
      } else {
        setToken(storedToken);
        setUser(storedUser);
      }
    } else {
      logout();
    }
    setLoading(false);

    // Escuchar eventos de token expirado o no autorizado
    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('bodegacloud:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('bodegacloud:unauthorized', handleUnauthorized);
    };
  }, [logout]);

  const login = async (email, password, remember = true) => {
    const data = await authService.login(email, password, remember);
    setToken(data.token);
    setUser(data.usuario);
    return data;
  };

  const role = user?.rol || null;
  const isAdmin = role === 'ADMINISTRADOR';
  const isCajero = role === 'CAJERO';
  const isAuthenticated = Boolean(token && user);

  const value = {
    user,
    token,
    role,
    isAdmin,
    isCajero,
    isAuthenticated,
    loading,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
}
