import { useEffect, useRef } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

type DomainListener = {
  domains: Set<string>;
  callback: () => void;
};

class RealtimeService {
  private eventSource: EventSource | null = null;
  private activeToken: string | null = null;
  private reconnectTimer: number | null = null;
  private pollTimer: number | null = null;
  private globalBound = false;
  private listeners = new Set<DomainListener>();

  private getToken(): string | null {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const urlToken = params.get('token');
        if (urlToken) {
          localStorage.setItem('token', urlToken);
          const urlUser = params.get('user');
          if (urlUser) {
            try {
              localStorage.setItem('user', decodeURIComponent(urlUser));
            } catch {}
          }
          params.delete('token');
          params.delete('user');
          const cleanSearch = params.toString();
          const newUrl = window.location.pathname + (cleanSearch ? `?${cleanSearch}` : '');
          window.history.replaceState({}, '', newUrl);
          return urlToken;
        }
      }
      return localStorage.getItem('token');
    } catch {
      return null;
    }
  }

  private bindGlobalSync(): void {
    if (this.globalBound || typeof window === 'undefined') return;
    this.globalBound = true;

    const triggerVisibleSync = () => {
      this.ensureConnected();
      if (document.visibilityState === 'visible' && this.listeners.size > 0 && this.getToken()) {
        this.notify(['all']);
      }
    };

    window.addEventListener('focus', triggerVisibleSync);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerVisibleSync();
      }
    });
    window.addEventListener('storage', (e: StorageEvent) => {
      if (e.key === 'token') {
        this.ensureConnected();
        if (this.listeners.size > 0 && this.getToken()) {
          this.notify(['all']);
        }
      }
    });

    if (this.pollTimer === null) {
      this.pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible' && this.listeners.size > 0 && this.getToken()) {
          this.ensureConnected();
          this.notify(['all']);
        }
      }, 4000);
    }
  }

  ensureConnected(): void {
    this.bindGlobalSync();
    const token = this.getToken();
    if (!token) {
      this.disconnect();
      return;
    }
    if (this.eventSource && this.activeToken === token && this.eventSource.readyState !== EventSource.CLOSED) {
      return;
    }

    this.disconnect();
    this.activeToken = token;

    const streamUrl = `${API_BASE}/realtime/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(streamUrl);
    this.eventSource = es;

    es.addEventListener('invalidate', (evt: MessageEvent) => {
      try {
        const parsed = JSON.parse(evt.data);
        const domains: string[] = Array.isArray(parsed?.domains) ? parsed.domains : ['all'];
        this.notify(domains);
      } catch {
        this.notify(['all']);
      }
    });

    es.onerror = () => {
      if (this.eventSource !== es) return;
      es.close();
      this.eventSource = null;
      if (this.reconnectTimer !== null) {
        window.clearTimeout(this.reconnectTimer);
      }
      this.reconnectTimer = window.setTimeout(() => {
        this.reconnectTimer = null;
        this.ensureConnected();
      }, 2500);
    };
  }

  disconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.activeToken = null;
  }

  notify(domains: string[]): void {
    const incoming = new Set(domains.map((d) => String(d).toLowerCase()));
    const isAll = incoming.has('all');

    for (const entry of Array.from(this.listeners)) {
      if (isAll || entry.domains.has('all')) {
        entry.callback();
        continue;
      }
      for (const d of entry.domains) {
        if (incoming.has(d)) {
          entry.callback();
          break;
        }
      }
    }
  }

  subscribe(domains: string[], callback: () => void): () => void {
    this.ensureConnected();
    const entry: DomainListener = {
      domains: new Set(domains.map((d) => d.toLowerCase())),
      callback,
    };
    this.listeners.add(entry);
    return () => {
      this.listeners.delete(entry);
    };
  }
}

export const realtimeService = new RealtimeService();

export function useRealtimeRefresh(domains: string[], onRefresh: () => void): void {
  const callbackRef = useRef(onRefresh);
  callbackRef.current = onRefresh;
  const domainsKey = domains.join('|');

  useEffect(() => {
    let debounceTimer: number | null = null;
    const unsubscribe = realtimeService.subscribe(
      domainsKey.split('|').filter(Boolean),
      () => {
        if (debounceTimer !== null) {
          window.clearTimeout(debounceTimer);
        }
        debounceTimer = window.setTimeout(() => {
          debounceTimer = null;
          callbackRef.current();
        }, 180);
      },
    );

    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      unsubscribe();
    };
  }, [domainsKey]);
}
