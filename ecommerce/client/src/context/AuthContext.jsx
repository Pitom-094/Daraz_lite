import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    const token = localStorage.getItem('daraz_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/me');
      setUser(data.user);
      return data.user;
    } catch {
      localStorage.removeItem('daraz_token');
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
  }, []);

  function saveAuth(token, userObj) {
    localStorage.setItem('daraz_token', token);
    setUser(userObj);
  }

  function logout() {
    localStorage.removeItem('daraz_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, saveAuth, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
