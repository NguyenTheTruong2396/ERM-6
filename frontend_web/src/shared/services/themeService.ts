import { API_BASE_URL as API_BASE } from '@shared/config/apiConfig';
const THEME_STORAGE_KEY = 'erm6_system_theme';

export type SystemTheme = 'light' | 'dark';

export function normalizeTheme(theme?: string | null): SystemTheme {
  return String(theme || '').trim().toLowerCase() === 'dark' ? 'dark' : 'light';
}

export const themeService = {
  getCachedTheme(): SystemTheme {
    try {
      return normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      return 'light';
    }
  },

  applyTheme(theme?: string | null): SystemTheme {
    const normalized = normalizeTheme(theme);
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (normalized === 'dark') {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
    return normalized;
  },

  async syncSystemThemeFromServer(): Promise<SystemTheme> {
    try {
      const res = await fetch(`${API_BASE}/system/public`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      });
      if (!res.ok) return this.getCachedTheme();
      const json = await res.json();
      if (json?.success && json?.data?.theme) {
        return this.applyTheme(json.data.theme);
      }
    } catch {
      // Keep cached theme if server is unreachable
    }
    return this.getCachedTheme();
  },

  initSystemTheme(): void {
    this.applyTheme(this.getCachedTheme());
    void this.syncSystemThemeFromServer();
  },
};
