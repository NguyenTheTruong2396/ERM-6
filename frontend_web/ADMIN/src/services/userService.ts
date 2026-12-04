const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export interface BackendUser {
  id: number;
  email: string | null;
  phoneNumber: string | null;
  parentPhone?: string | null;
  fullName: string;
  roleId: number; // 1: Admin, 2: Teacher, 3: Student, 4: Parent
  classroomId: number | null;
  classroom?: { id: number; name: string } | null;
  avatarUrl: string | null;
  dob?: string | null;
  gender?: boolean | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
}

export const formatDateVN = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  const cleanDate = String(dateStr).split('T')[0]; // Lấy phần YYYY-MM-DD
  const parts = cleanDate.split('-');
  if (parts.length !== 3) return cleanDate;
  const [yyyy, mm, dd] = parts;
  return `${dd.padStart(2, '0')}/${mm.padStart(2, '0')}/${yyyy}`;
};

const getToken = (): string | null => {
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
};

getToken();

const getAuthHeaders = (isJson = true): HeadersInit => {
  const token = getToken();
  return {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const extractUsersList = (data: any): BackendUser[] => {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.users)) return data.users;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.rows)) return data.rows;
  return [];
};

export const userService = {
  async getMyProfile(): Promise<ApiResponse<BackendUser>> {
    try {
      const res = await fetch(`${API_BASE}/users/me`, {
        method: 'GET',
        cache: 'no-store',
        headers: getAuthHeaders(true),
      });
      const json = await res.json();
      if (json.success && json.data) {
        localStorage.setItem('user', JSON.stringify(json.data));
      }
      return json;
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Không thể tải thông tin tài khoản!',
      };
    }
  },

  async getUsersByRole(roleId: number): Promise<ApiResponse<BackendUser[]>> {
    try {
      const res = await fetch(`${API_BASE}/users?roleId=${roleId}&limit=500`, {
        method: 'GET',
        cache: 'no-store',
        headers: getAuthHeaders(true),
      });
      const json = await res.json();
      if (!json.success) {
        return { success: false, message: json.message || 'Không thể tải danh sách người dùng!' };
      }
      const allUsers = extractUsersList(json.data);
      const filteredByRole = allUsers.filter((u) => Number(u.roleId) === Number(roleId));
      return {
        success: true,
        message: json.message || 'Thành công',
        data: filteredByRole,
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối đến máy chủ Backend!',
      };
    }
  },

  async createUser(payload: {
    fullName: string;
    email?: string | null;
    password?: string;
    phoneNumber?: string | null;
    parentPhone?: string | null;
    dob?: string | null;
    gender?: boolean | null;
    roleId: number;
    classroomId?: number | null;
  }): Promise<ApiResponse<BackendUser>> {
    try {
      const res = await fetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          ...payload,
          password: payload.password || '123456',
        }),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi tạo tài khoản mới!',
      };
    }
  },

  async updateUser(
    id: number,
    payload: {
      fullName?: string;
      email?: string | null;
      phoneNumber?: string | null;
      parentPhone?: string | null;
      dob?: string | null;
      gender?: boolean | null;
      classroomId?: number | null;
      isActive?: boolean;
      password?: string;
    }
  ): Promise<ApiResponse<BackendUser>> {
    try {
      const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi cập nhật tài khoản!',
      };
    }
  },

  async deleteUser(id: number): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/users/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(true),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi xóa tài khoản!',
      };
    }
  },

  async importStudentsExcel(file: File): Promise<ApiResponse> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_BASE}/users/import-students`, {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: formData,
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi tải lên file Excel!',
      };
    }
  },

  async downloadStudentTemplate(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/users/import-students/template`, {
        method: 'GET',
        headers: getAuthHeaders(false),
      });

      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = 'Mau_Import_Hoc_Sinh_ERM6.xlsx';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(blobUrl);
        return { success: true, message: 'Đã tải xuống file mẫu Excel thành công!' };
      }

      // Fallback: Tạo file CSV chuẩn UTF-8 BOM mở trực tiếp bằng Excel nếu Backend chưa có route template
      const csvHeader = '\uFEFFfullName,email,phoneNumber,parentPhone,dob,gender,classroomId\n';
      const csvSample = 'Nguyễn Văn An,an.nv@student.erm6.edu.vn,0901234567,0909876543,2014-05-15,Nam,1\n';
      const blob = new Blob([csvHeader + csvSample], { type: 'text/csv;charset=utf-8;' });
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'Mau_Import_Hoc_Sinh_ERM6.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);

      return { success: true, message: 'Đã tải xuống biểu mẫu danh sách học sinh!' };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi khi tải file mẫu!',
      };
    }
  },
  
};