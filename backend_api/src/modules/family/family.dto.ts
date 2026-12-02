export interface IParentStudentLinkRow {
  id: number;
  parent_id: number;
  student_id: number;
  status: boolean;
  created_at: Date;
  // Các trường JOIN từ bảng user_management.users và classroom
  parent_name?: string;
  parent_email?: string | null;
  parent_phone?: string | null;
  parent_avatar?: string | null;
  student_name?: string;
  student_email?: string | null;
  student_phone?: string | null;
  student_avatar?: string | null;
  student_classroom_id?: number | null;
  classroom_name?: string | null;
}

export interface FamilyLinkResponseDTO {
  id: number;
  parentId: number;
  studentId: number;
  status: boolean;
  createdAt: Date;
  parent: {
    id: number;
    fullName: string;
    email: string | null;
    phoneNumber: string | null;
    avatarUrl: string | null;
  };
  student: {
    id: number;
    fullName: string;
    email: string | null;
    phoneNumber: string | null;
    avatarUrl: string | null;
    classroomId: number | null;
    classroomName: string | null;
  };
}

export interface LinkListQueryDTO {
  page?: number;
  limit?: number;
  search?: string;
  status?: boolean;
  parentId?: number;
  studentId?: number;
}

export interface AdminCreateLinkDTO {
  parentId: number;
  studentId: number;
  status?: boolean;
}

export interface ParentRequestLinkDTO {
  studentEmail?: string;
  studentId?: number;
}

export const toFamilyLinkDTO = (row: IParentStudentLinkRow): FamilyLinkResponseDTO => ({
  id: row.id,
  parentId: row.parent_id,
  studentId: row.student_id,
  status: row.status,
  createdAt: row.created_at,
  parent: {
    id: row.parent_id,
    fullName: row.parent_name ?? '',
    email: row.parent_email ?? null,
    phoneNumber: row.parent_phone ?? null,
    avatarUrl: row.parent_avatar ?? null,
  },
  student: {
    id: row.student_id,
    fullName: row.student_name ?? '',
    email: row.student_email ?? null,
    phoneNumber: row.student_phone ?? null,
    avatarUrl: row.student_avatar ?? null,
    classroomId: row.student_classroom_id ?? null,
    classroomName: row.classroom_name ?? null,
  },
});