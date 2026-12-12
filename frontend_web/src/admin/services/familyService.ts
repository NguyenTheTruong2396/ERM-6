import { authService } from '@shared/services/authService';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export interface LinkedUserSummary {
  id: number;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  parentPhone?: string | null;
  classroomId?: number | null;
  classroomName?: string | null;
  avatarUrl?: string | null;
}

export interface FamilyLinkItem {
  id: number;
  parentId: number;
  studentId: number;
  status: boolean;
  createdAt?: string;
  updatedAt?: string;
  parent: LinkedUserSummary;
  student: LinkedUserSummary;
}

export interface FamilyLinkListResponse {
  items: FamilyLinkItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
}

const getAuthHeaders = (): HeadersInit => {
  const token = authService.getToken('admin');
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const familyService = {
  // 1. Lấy danh sách liên kết (có phân trang & tìm kiếm)
  async getAllLinks(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: boolean;
  }): Promise<ApiResponse<FamilyLinkListResponse>> {
    try {
      const query = new URLSearchParams();
      query.set('page', String(params?.page ?? 1));
      query.set('limit', String(params?.limit ?? 100));
      if (params?.search?.trim()) query.set('search', params.search.trim());
      if (params?.status !== undefined) query.set('status', String(params.status));

      const res = await fetch(`${API_BASE}/family/links?${query.toString()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!json.success) {
        return { success: false, message: json.message || 'Không thể tải danh sách liên kết!' };
      }

      const rawData = json.data;
      const items: FamilyLinkItem[] = Array.isArray(rawData)
        ? rawData
        : Array.isArray(rawData?.items)
          ? rawData.items
          : [];
      const pagination = rawData?.pagination ?? {
        page: 1,
        limit: items.length || 10,
        total: items.length,
        totalPages: 1,
      };

      return {
        success: true,
        message: json.message || 'Thành công',
        data: { items, pagination },
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối đến máy chủ Backend!',
      };
    }
  },

  // 2. Tạo liên kết thủ công (Admin)
  async createLink(payload: {
    parentId: number;
    studentId: number;
    status?: boolean;
  }): Promise<ApiResponse<FamilyLinkItem>> {
    try {
      const res = await fetch(`${API_BASE}/family/links`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi tạo liên kết!',
      };
    }
  },

  // 3. Khóa / Mở khóa liên kết
  async updateLinkStatus(linkId: number, status: boolean): Promise<ApiResponse<FamilyLinkItem>> {
    try {
      const res = await fetch(`${API_BASE}/family/links/${linkId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi cập nhật trạng thái liên kết!',
      };
    }
  },

  // 4. Xóa liên kết
  async deleteLink(linkId: number): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/family/links/${linkId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi xóa liên kết!',
      };
    }
  },

  // 5. Tự động ghép cặp theo SĐT phụ huynh
  async autoLinkByPhone(): Promise<ApiResponse<{ newlyLinkedCount: number }>> {
    try {
      const res = await fetch(`${API_BASE}/family/auto-link`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      return await res.json();
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'Lỗi kết nối khi tự động ghép cặp!',
      };
    }
  },
};