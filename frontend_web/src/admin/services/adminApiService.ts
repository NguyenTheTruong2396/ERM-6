import { authService } from '@shared/services/authService';

import { API_BASE_URL as API_BASE } from '@shared/config/apiConfig';

function getAuthHeaders(isJson = true): HeadersInit {
  const token = authService.getToken('admin');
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
        ...getAuthHeaders(options.body !== undefined),
        ...(options.headers || {}),
      },
    });
    return await res.json();
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Lỗi kết nối đến máy chủ Backend!',
    };
  }
}

export const adminApiService = {
  // Analytics
  getOverview() {
    return requestJson('/analytics/overview');
  },
  getScoreDistribution() {
    return requestJson('/analytics/score-distribution');
  },
  getKnowledgeGaps(params?: { limit?: number }) {
    const qs = params?.limit ? `?limit=${params.limit}` : '';
    return requestJson(`/analytics/knowledge-gaps${qs}`);
  },
  getKcMastery() {
    return requestJson('/analytics/kc-mastery');
  },

  // Classes
  async getAllClasses(schoolYear?: string) {
    const q = new URLSearchParams({ limit: '100' });
    if (schoolYear && schoolYear !== 'ALL') q.set('schoolYear', schoolYear);
    const res = await requestJson(`/classes?${q.toString()}`);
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
  getClassById(id: number) {
    return requestJson(`/classes/${id}`);
  },
  async getClassStudents(id: number) {
    const res = await requestJson(`/classes/${id}/students?limit=100`);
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
  getAvailableTeachers() {
    return requestJson('/classes/teachers');
  },
  createClass(payload: { name: string; grade?: number; schoolYear: string; teacherId: number; studentIds?: number[] }) {
    return requestJson('/classes', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateClass(id: number, payload: { name?: string; grade?: number; schoolYear?: string; teacherId?: number }) {
    return requestJson(`/classes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  assignTeacher(id: number, teacherId: number) {
    return requestJson(`/classes/${id}/assign-teacher`, { method: 'PATCH', body: JSON.stringify({ teacherId }) });
  },
  deleteClass(id: number) {
    return requestJson(`/classes/${id}`, { method: 'DELETE' });
  },
  addStudentsToClass(id: number, studentIds: number[]) {
    return requestJson(`/classes/${id}/students`, { method: 'POST', body: JSON.stringify({ studentIds }) });
  },
  removeStudentFromClass(classId: number, studentId: number) {
    return requestJson(`/classes/${classId}/students/${studentId}`, { method: 'DELETE' });
  },

  // Questions
  getQuestions(params?: {
    page?: number;
    limit?: number;
    unitId?: number;
    kcId?: number;
    skill?: string;
    difficulty?: string;
    keyword?: string;
  }) {
    const q = new URLSearchParams();
    q.set('page', String(params?.page ?? 1));
    q.set('limit', String(params?.limit ?? 30));
    if (params?.unitId) q.set('unitId', String(params.unitId));
    if (params?.kcId) q.set('kcId', String(params.kcId));
    if (params?.skill && params.skill !== 'ALL') q.set('skill', params.skill);
    if (params?.difficulty && params.difficulty !== 'ALL') q.set('difficulty', params.difficulty);
    if (params?.keyword?.trim()) q.set('keyword', params.keyword.trim());
    return requestJson(`/questions?${q.toString()}`);
  },
  getQuestionMetadata() {
    return requestJson('/questions/metadata');
  },
  createQuestion(payload: any) {
    return requestJson('/questions', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateQuestion(id: number, payload: any) {
    return requestJson(`/questions/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  deleteQuestion(id: number) {
    return requestJson(`/questions/${id}`, { method: 'DELETE' });
  },

  // AI Roadmaps
  getAllRoadmaps(params?: {
    studentId?: number;
    kcId?: number;
    status?: string;
    priorityLevel?: number;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    q.set('page', String(params?.page ?? 1));
    q.set('limit', String(params?.limit ?? 100));
    if (params?.studentId) q.set('studentId', String(params.studentId));
    if (params?.kcId) q.set('kcId', String(params.kcId));
    if (params?.status && params.status !== 'ALL') q.set('status', params.status);
    if (params?.priorityLevel) q.set('priorityLevel', String(params.priorityLevel));
    return requestJson(`/roadmap/admin?${q.toString()}`);
  },
  updateRoadmap(id: number, payload: { priorityLevel?: number; status?: 'IN_PROGRESS' | 'COMPLETED' }) {
    return requestJson(`/roadmap/admin/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  // System Settings
  getSystemSettings(signal?: AbortSignal) {
    return requestJson<{
      id: number;
      logoApp: string | null;
      smtpEmail: string | null;
      hasSmtpPassword: boolean;
      smsGatewayUrl: string | null;
      hasSmsGatewayToken: boolean;
      theme: string;
      defaultTimeExam: number;
      masteryThreshold: number;
      isActive: boolean;
    }>('/system', { signal });
  },
  updateSystemSettings(payload: {
    logoApp?: string | null;
    smtpEmail?: string | null;
    smtpPassword?: string | null;
    smsGatewayUrl?: string | null;
    smsGatewayToken?: string | null;
    theme?: string;
    defaultTimeExam?: number;
    masteryThreshold?: number;
    isActive?: boolean;
  }) {
    return requestJson('/system', { method: 'PATCH', body: JSON.stringify(payload) });
  },
};
