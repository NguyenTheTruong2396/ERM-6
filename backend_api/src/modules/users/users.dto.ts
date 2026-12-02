import { IUser } from './users.model';

export interface UpdateProfileDTO {
  email?: string | null;
  fullName?: string;
  fullname?: string;
  phoneNumber?: string | null;
  phone?: string | null;
  parentPhone?: string | null;
  avatarUrl?: string | null;
  dob?: string | null;
  gender?: boolean;
}

export interface ChangePasswordDTO {
  oldPassword?: string;
  currentPassword?: string;
  newPassword: string;
}

export interface AdminCreateUserDTO {
  email?: string | null;
  phoneNumber?: string | null;
  parentPhone?: string | null;
  password?: string | null;
  fullName: string;
  roleId: number;
  classroomId?: number | null;
  avatarUrl?: string | null;
  dob?: string | null;
  gender?: boolean;
  isActive?: boolean;
  mustChangePassword?: boolean;
}

export interface AdminUpdateUserDTO {
  email?: string | null;
  phoneNumber?: string | null;
  parentPhone?: string | null;
  password?: string | null;
  fullName?: string;
  roleId?: number;
  classroomId?: number | null;
  avatarUrl?: string | null;
  dob?: string | null;
  gender?: boolean;
  isActive?: boolean;
  mustChangePassword?: boolean;
}

export interface UserListQueryDTO {
  page?: number;
  limit?: number;
  search?: string;
  roleId?: number;
  isActive?: boolean;
}

export interface ImportedStudentResult {
  row: number;
  id: number;
  fullName: string;
  email: string;
  generatedPassword: string;
  classroomId: number | null;
  parentPhone: string | null;
  mustChangePassword: boolean;
}

export interface ImportExcelErrorItem {
  row: number;
  email?: string;
  fullName?: string;
  reason: string;
}

export interface ImportStudentsResponseDTO {
  totalRows: number;
  successCount: number;
  failedCount: number;
  createdStudents: ImportedStudentResult[];
  errors: ImportExcelErrorItem[];
}

export interface UserProfileResponseDTO {
  id: number;
  email: string | null;
  phoneNumber: string | null;
  parentPhone: string | null;
  fullName: string;
  roleId: number;
  classroomId: number | null;
  classroomName: string | null;
  avatarUrl: string | null;
  dob: Date | null;
  gender: boolean;
  isActive: boolean;
  mustChangePassword: boolean;
  hasPassword: boolean;
  isGoogleLinked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const toUserProfileDTO = (user: IUser): UserProfileResponseDTO => ({
  id: user.id,
  email: user.email,
  phoneNumber: user.phone_number,
  parentPhone: user.parent_phone,
  fullName: user.full_name,
  roleId: user.role_id,
  classroomId: user.classroom_id,
  classroomName: user.classroom_name ?? null,
  avatarUrl: user.avatar_url,
  dob: user.dob,
  gender: user.gender,
  isActive: user.is_active,
  mustChangePassword: Boolean(user.must_change_password),
  hasPassword: Boolean(user.password_hash),
  isGoogleLinked: Boolean(user.google_id),
  createdAt: user.created_at,
  updatedAt: user.updated_at,
});