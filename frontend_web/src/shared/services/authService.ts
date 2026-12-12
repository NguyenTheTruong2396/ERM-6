export type PortalRole = 'admin' | 'teacher';

export interface UserData {
  id: number;
  email: string | null;
  phoneNumber: string | null;
  fullName: string;
  roleId: number; // 1: admin, 2: teacher, 3: student, 4: parent
  classroomId: number | null;
  avatarUrl: string | null;
  dob?: string | Date | null;
  gender?: boolean;
  isActive?: boolean;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    user: UserData;
    token: string;
  };
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const detectPortalFromPath = (
  pathname = typeof window !== 'undefined' ? window.location.pathname : '',
): PortalRole | null => {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/teacher')) return 'teacher';
  return null;
};

const getStorageKeys = (portal: PortalRole) => ({
  token: `${portal}_token`,
  user: `${portal}_user`,
  roleId: `${portal}_roleId`,
});

const resolvePortal = (portal?: PortalRole): PortalRole => {
  if (portal) return portal;
  return detectPortalFromPath() ?? 'teacher';
};

export const authService = {
  async login(email: string, password: string): Promise<LoginResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      return data;
    } catch (error: any) {
      return {
        success: false,
        message:
          error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError')
            ? 'Không thể kết nối đến máy chủ Backend (http://localhost:5000). Vui lòng kiểm tra server Backend đã chạy chưa!'
            : error.message || 'Lỗi kết nối đến máy chủ',
      };
    }
  },

  setSession(portal: PortalRole, user: UserData, token: string) {
    const keys = getStorageKeys(portal);
    localStorage.setItem(keys.token, token);
    localStorage.setItem(keys.user, JSON.stringify(user));
    localStorage.setItem(keys.roleId, String(user.roleId));
  },

  getCurrentUser(portal?: PortalRole): UserData | null {
    const keys = getStorageKeys(resolvePortal(portal));
    const userStr = localStorage.getItem(keys.user);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  setCurrentUser(user: UserData | Record<string, any>, portal?: PortalRole) {
    const keys = getStorageKeys(resolvePortal(portal));
    localStorage.setItem(keys.user, JSON.stringify(user));
  },

  getToken(portal?: PortalRole): string | null {
    const keys = getStorageKeys(resolvePortal(portal));
    return localStorage.getItem(keys.token);
  },

  getRoleId(portal?: PortalRole): number | null {
    const keys = getStorageKeys(resolvePortal(portal));
    const roleIdStr = localStorage.getItem(keys.roleId);
    return roleIdStr ? parseInt(roleIdStr, 10) : null;
  },

  logout(portal?: PortalRole) {
    const targetPortal = portal ?? detectPortalFromPath();
    if (targetPortal) {
      const keys = getStorageKeys(targetPortal);
      localStorage.removeItem(keys.token);
      localStorage.removeItem(keys.user);
      localStorage.removeItem(keys.roleId);
    } else {
      (['admin', 'teacher'] as PortalRole[]).forEach((p) => {
        const keys = getStorageKeys(p);
        localStorage.removeItem(keys.token);
        localStorage.removeItem(keys.user);
        localStorage.removeItem(keys.roleId);
      });
    }
  },
};
