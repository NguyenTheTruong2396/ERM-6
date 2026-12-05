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

  getCurrentUser(): UserData | null {
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  getToken(): string | null {
    return localStorage.getItem('token');
  },

  getRoleId(): number | null {
    const roleIdStr = localStorage.getItem('roleId');
    return roleIdStr ? parseInt(roleIdStr, 10) : null;
  },

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('roleId');
  },
};

