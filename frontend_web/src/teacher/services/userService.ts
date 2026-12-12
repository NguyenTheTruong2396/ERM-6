import { authService, UserData } from '@shared/services/authService';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
}

const getAuthHeaders = (isJson = true): HeadersInit => {
  const token = authService.getToken('teacher');
  return {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const userService = {
  // 1. Lấy hồ sơ giáo viên hiện tại: GET /api/users/me
  async getMyProfile(): Promise<ApiResponse<UserData>> {
    try {
      const res = await fetch(`${API_BASE}/users/me`, {
        method: 'GET',
        cache: 'no-store',
        headers: getAuthHeaders(true),
      });
      const json = await res.json();
      if (json.success && json.data) {
        authService.setCurrentUser(json.data, 'teacher');
      }
      return json;
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Không thể tải thông tin giáo viên từ máy chủ!',
      };
    }
  },

  // 2. Cập nhật tên & số điện thoại: PUT /api/users/me
  async updateMyProfile(payload: {
    fullName: string;
    phoneNumber: string | null;
  }): Promise<ApiResponse<UserData>> {
    try {
      const res = await fetch(`${API_BASE}/users/me`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && json.data) {
        authService.setCurrentUser(json.data, 'teacher');
      }
      return json;
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi cập nhật thông tin!',
      };
    }
  },

  // 3. Upload ảnh đại diện thật: POST /api/users/me/avatar
  async uploadAvatar(file: File): Promise<ApiResponse<UserData>> {
    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const res = await fetch(`${API_BASE}/users/me/avatar`, {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: formData,
      });
      const json = await res.json();
      if (json.success && json.data) {
        authService.setCurrentUser(json.data, 'teacher');
      }
      return json;
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Tải ảnh đại diện thất bại!',
      };
    }
  },

  // 4. Đổi mật khẩu: PUT /api/users/change-password
  async changePassword(payload: {
    oldPassword: string;
    newPassword: string;
  }): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/users/change-password`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi đổi mật khẩu!',
      };
    }
  },
};