import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

export type UserRole = 'ADMIN' | 'RECEPTIONIST' | 'DOCTOR' | 'PHARMACIST' | 'THERAPIST';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  roleDisplayName: string;
  doctor?: {
    id: string;
    doctorCode: string;
    fullName: string;
    qualification: string;
    specialization: string;
    registrationNumber?: string | null;
    consultationFee: number;
  } | null;
  staffProfile?: {
    staffCode: string;
    department?: string | null;
    designation?: string | null;
  } | null;
}

export interface ClinicInfo {
  clinicName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  currencySymbol: string;
  taxRatePercent: number;
  prescriptionHeader?: string;
  prescriptionFooter?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  clinic: ClinicInfo | null;
  loading: boolean;
  login: (identifier: string, password: string, rememberMe: boolean) => Promise<string>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  lastRealtimeEvent: { type: string; timestamp: string } | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [clinic, setClinic] = useState<ClinicInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRealtimeEvent, setLastRealtimeEvent] = useState<{
    type: string;
    timestamp: string;
  } | null>(null);

  const refreshMe = useCallback(async () => {
    try {
      const [pub, sess] = await Promise.all([
        api.get<{ clinic: ClinicInfo }>('/settings/public').catch(() => null),
        api.get<{ authenticated: boolean; user: AuthUser | null }>('/auth/session').catch(() => null),
      ]);
      if (pub?.clinic) setClinic(pub.clinic);
      setUser(sess?.authenticated ? sess.user : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  // Real-time WebSocket connection for instant dashboard synchronization (when supported by host)
  useEffect(() => {
    if (!user) return;
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalHost && import.meta.env.VITE_ENABLE_WS !== 'true') return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let closedByCleanup = false;

    const connect = () => {
      try {
        ws = new WebSocket(wsUrl);
        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg?.type && msg.type !== 'connected') {
              setLastRealtimeEvent({ type: msg.type, timestamp: msg.timestamp || new Date().toISOString() });
            }
          } catch {
            // ignore malformed message
          }
        };
        ws.onclose = () => {
          if (!closedByCleanup) {
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        };
      } catch {
        // fallback handled by polling
      }
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [user]);

  const login = async (identifier: string, password: string, rememberMe: boolean) => {
    const res = await api.post<{ user: AuthUser; redirectTo: string }>('/auth/login', {
      identifier,
      password,
      rememberMe,
    });
    setUser(res.user);
    return res.redirectTo;
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, clinic, loading, login, logout, refreshMe, lastRealtimeEvent }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
