import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authAPI, notificationAPI, profileAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({
    theme: localStorage.getItem('wattwise_theme') || 'dark',
    currency: '$',
    electricity_rate: 0.16,
    fixed_charge: 12,
    tax_percentage: 8,
    monthly_kwh_limit: 650,
    high_usage_alerts: true,
    weekly_digest: true,
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const applyThemeClass = useCallback((themeName) => {
    const root = document.documentElement;
    if (themeName === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('wattwise_theme', themeName);
  }, []);

  useEffect(() => {
    applyThemeClass(settings.theme);
  }, [settings.theme, applyThemeClass]);

  const refreshUnreadNotifications = useCallback(async () => {
    try {
      const res = await notificationAPI.list();
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // Ignore silent background notification errors
    }
  }, []);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('wattwise_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const [meRes, settingsRes] = await Promise.all([
        authAPI.me(),
        profileAPI.getSettings(),
      ]);
      setUser(meRes.data);
      setSettings(settingsRes.data);
      applyThemeClass(settingsRes.data.theme || 'dark');
      refreshUnreadNotifications();
    } catch {
      localStorage.removeItem('wattwise_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyThemeClass, refreshUnreadNotifications]);

  useEffect(() => {
    loadSession();
    const handleUnauth = () => {
      setUser(null);
      setUnreadCount(0);
    };
    window.addEventListener('wattwise-unauthorized', handleUnauth);
    return () => window.removeEventListener('wattwise-unauthorized', handleUnauth);
  }, [loadSession]);

  const login = async (credentials) => {
    const res = await authAPI.login(credentials);
    localStorage.setItem('wattwise_token', res.data.access_token);
    setUser(res.data.user);
    const settingsRes = await profileAPI.getSettings();
    setSettings(settingsRes.data);
    applyThemeClass(settingsRes.data.theme || 'dark');
    refreshUnreadNotifications();
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authAPI.register(payload);
    localStorage.setItem('wattwise_token', res.data.access_token);
    setUser(res.data.user);
    const settingsRes = await profileAPI.getSettings();
    setSettings(settingsRes.data);
    applyThemeClass(settingsRes.data.theme || 'dark');
    refreshUnreadNotifications();
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('wattwise_token');
    setUser(null);
    setUnreadCount(0);
  };

  const toggleTheme = async () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
    applyThemeClass(nextTheme);
    if (user) {
      try {
        const res = await profileAPI.updateSettings({ theme: nextTheme });
        setSettings(res.data);
      } catch {
        // Keep local toggle even if network fails
      }
    }
  };

  const updateLocalSettings = (nextSettings) => {
    setSettings(nextSettings);
    if (nextSettings?.theme) {
      applyThemeClass(nextSettings.theme);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        settings,
        updateLocalSettings,
        unreadCount,
        refreshUnreadNotifications,
        loading,
        login,
        register,
        logout,
        toggleTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
