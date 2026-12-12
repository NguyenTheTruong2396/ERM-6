import { authService } from '@shared/services/authService';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

function buildHeaders(isJson = true): HeadersInit {
  const token = authService.getToken('teacher');
  return {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function requestJson<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<{ success: boolean; message?: string; data?: T; pagination?: any }> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      cache: options.cache ?? 'no-store',
      ...options,
      headers: {
        ...buildHeaders(options.body !== undefined),
        ...(options.headers || {}),
      },
    });
    const json = await res.json();
    return json;
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Lỗi kết nối đến máy chủ Backend!',
    };
  }
}

export const teacherApiService = {
  getAnalyticsOverview(classId?: number) {
    const qs = classId ? `?classId=${classId}` : '';
    return requestJson(`/analytics/overview${qs}`);
  },

  getScoreDistribution(classId?: number) {
    const qs = classId ? `?classId=${classId}` : '';
    return requestJson(`/analytics/score-distribution${qs}`);
  },

  getKcMastery(params?: { classId?: number; unitId?: number; category?: string; search?: string }) {
    const q = new URLSearchParams();
    if (params?.classId) q.set('classId', String(params.classId));
    if (params?.unitId) q.set('unitId', String(params.unitId));
    if (params?.category && params.category !== 'ALL') q.set('category', params.category);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return requestJson(`/analytics/kc-mastery${qs ? `?${qs}` : ''}`);
  },

  getKnowledgeGaps(params?: { classId?: number; unitId?: number; category?: string; search?: string; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.classId) q.set('classId', String(params.classId));
    if (params?.unitId) q.set('unitId', String(params.unitId));
    if (params?.category && params.category !== 'ALL') q.set('category', params.category);
    if (params?.search) q.set('search', params.search);
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return requestJson(`/analytics/knowledge-gaps${qs ? `?${qs}` : ''}`);
  },

  getStudentAnalytics(studentId: number | string) {
    return requestJson(`/analytics/students/${studentId}`);
  },

  async getMyClasses() {
    const res = await requestJson('/classes/my-classes?limit=100');
    if (res.success) {
      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
          ? res.data.items
          : Array.isArray(res.data?.classes)
            ? res.data.classes
            : [];
      return { ...res, data: list };
    }
    return res;
  },

  async getClassStudents(classId: number | string) {
    const res = await requestJson(`/classes/${classId}/students?limit=100`);
    if (res.success) {
      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
          ? res.data.items
          : Array.isArray(res.data?.students)
            ? res.data.students
            : [];
      return { ...res, data: list };
    }
    return res;
  },

  getStaffRoadmaps(params?: {
    studentId?: number;
    kcId?: number;
    status?: string;
    priorityLevel?: number;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.studentId) q.set('studentId', String(params.studentId));
    if (params?.kcId) q.set('kcId', String(params.kcId));
    if (params?.status) q.set('status', params.status);
    if (params?.priorityLevel) q.set('priorityLevel', String(params.priorityLevel));
    q.set('page', String(params?.page ?? 1));
    q.set('limit', String(params?.limit ?? 100));
    return requestJson(`/roadmap/admin?${q.toString()}`);
  },

  getStaffRoadmapDetail(roadmapId: number) {
    return requestJson(`/roadmap/admin/${roadmapId}`);
  },

  updateStaffRoadmap(
    roadmapId: number,
    payload: { priorityLevel?: number; status?: 'IN_PROGRESS' | 'COMPLETED'; recommendationPlaylist?: any[] },
  ) {
    return requestJson(`/roadmap/admin/${roadmapId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
