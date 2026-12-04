export interface IClassroomRow {
  id: number;
  name: string;
  grade: number;
  school_year: string;
  teacher_id: number;
  created_at: Date;
  teacher_name?: string | null;
  teacher_email?: string | null;
  teacher_phone?: string | null;
  teacher_avatar?: string | null;
  student_count?: number;
}

export interface IClassStudentRow {
  id: number;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  parent_phone: string | null;
  avatar_url: string | null;
  dob: Date | null;
  gender: boolean;
  is_active: boolean;
  classroom_id: number | null;
  created_at: Date;
}

export interface ITeacherSummaryRow {
  id: number;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  avatar_url: string | null;
  is_active: boolean;
  assigned_class_count: number;
}

export interface ClassListQueryDTO {
  page?: number;
  limit?: number;
  search?: string;
  schoolYear?: string;
  grade?: number;
  teacherId?: number;
}

export interface ClassStudentQueryDTO {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

export interface CreateClassDTO {
  name: string;
  grade?: number;
  schoolYear: string;
  teacherId: number;
  studentIds?: number[];
}

export interface UpdateClassDTO {
  name?: string;
  grade?: number;
  schoolYear?: string;
  teacherId?: number;
}

export interface AssignTeacherDTO {
  teacherId: number;
}

export interface ManageClassStudentsDTO {
  studentId?: number;
  studentIds?: number[];
}

export interface ClassTeacherDTO {
  id: number;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
}

export interface ClassroomResponseDTO {
  id: number;
  name: string;
  grade: number;
  schoolYear: string;
  teacherId: number;
  studentCount: number;
  createdAt: Date;
  teacher: ClassTeacherDTO | null;
}

export interface ClassStudentDTO {
  id: number;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  parentPhone: string | null;
  avatarUrl: string | null;
  dob: Date | null;
  gender: boolean;
  isActive: boolean;
  classroomId: number | null;
  createdAt: Date;
}

export interface ClassDetailResponseDTO extends ClassroomResponseDTO {
  students: ClassStudentDTO[];
}

export interface TeacherAssignmentSummaryDTO {
  id: number;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  assignedClassCount: number;
}

export const toClassroomDTO = (row: IClassroomRow): ClassroomResponseDTO => ({
  id: row.id,
  name: row.name,
  grade: Number(row.grade),
  schoolYear: row.school_year,
  teacherId: row.teacher_id,
  studentCount: Number(row.student_count ?? 0),
  createdAt: row.created_at,
  teacher: row.teacher_id
    ? {
        id: row.teacher_id,
        fullName: row.teacher_name ?? '',
        email: row.teacher_email ?? null,
        phoneNumber: row.teacher_phone ?? null,
        avatarUrl: row.teacher_avatar ?? null,
      }
    : null,
});

export const toClassStudentDTO = (row: IClassStudentRow): ClassStudentDTO => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  phoneNumber: row.phone_number,
  parentPhone: row.parent_phone,
  avatarUrl: row.avatar_url,
  dob: row.dob,
  gender: row.gender,
  isActive: row.is_active,
  classroomId: row.classroom_id,
  createdAt: row.created_at,
});

export const toTeacherAssignmentSummaryDTO = (
  row: ITeacherSummaryRow
): TeacherAssignmentSummaryDTO => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  phoneNumber: row.phone_number,
  avatarUrl: row.avatar_url,
  isActive: row.is_active,
  assignedClassCount: Number(row.assigned_class_count ?? 0),
});
