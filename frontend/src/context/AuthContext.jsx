import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('stacklab_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('stacklab_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('stacklab_token')));

  const refreshProfile = useCallback(async () => {
    const activeToken = localStorage.getItem('stacklab_token');
    if (!activeToken) {
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      const profile = res.data.data;
      setUser(profile);
      localStorage.setItem('stacklab_user', JSON.stringify(profile));
      return profile;
    } catch {
      localStorage.removeItem('stacklab_token');
      localStorage.removeItem('stacklab_user');
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      refreshProfile();
    } else {
      setLoading(false);
    }
  }, [token, refreshProfile]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: loggedUser, token: jwt } = res.data.data;
    localStorage.setItem('stacklab_token', jwt);
    localStorage.setItem('stacklab_user', JSON.stringify(loggedUser));
    setToken(jwt);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (fullName, email, password) => {
    const res = await api.post('/auth/register', { fullName, email, password });
    const { user: registeredUser, token: jwt } = res.data.data;
    localStorage.setItem('stacklab_token', jwt);
    localStorage.setItem('stacklab_user', JSON.stringify(registeredUser));
    setToken(jwt);
    setUser(registeredUser);
    return registeredUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session even if token is already expired
    } finally {
      localStorage.removeItem('stacklab_token');
      localStorage.removeItem('stacklab_user');
      setToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshProfile,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
