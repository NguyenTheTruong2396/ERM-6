import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import * as XLSX from 'xlsx';
import { UsersModel, IUser, UpdateUserFields } from './users.model';
import {
  UpdateProfileDTO,
  ChangePasswordDTO,
  AdminCreateUserDTO,
  AdminUpdateUserDTO,
  UserListQueryDTO,
  UserProfileResponseDTO,
  ImportStudentsResponseDTO,
  ImportedStudentResult,
  ImportExcelErrorItem,
  toUserProfileDTO,
} from './users.dto';

// Kiểm tra tài khoản học sinh do nhà trường cấp (có classroom_id hoặc parent_phone từ danh sách trường)
const isSchoolProvidedStudent = (user: IUser): boolean => {
  return (
    user.role_id === 3 &&
    (user.classroom_id !== null ||
      (user.parent_phone !== null && user.parent_phone.trim() !== ''))
  );
};

// Sinh mật khẩu tạm dễ đọc cho học sinh lớp 6 (VD: Erm6@4829)
const generateTempStudentPassword = (): string => {
  const randomDigits = crypto.randomInt(1000, 9999).toString();
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const randChar = letters[crypto.randomInt(0, letters.length)];
  return `Erm6@${randChar}${randomDigits}`;
};

// Chuẩn hóa giới tính từ Excel (Nam / Male / true / 1 -> true; Nữ / Female / false / 0 -> false)
const parseExcelGender = (raw: any): boolean => {
  if (raw === undefined || raw === null || String(raw).trim() === '') return true;
  const val = String(raw).trim().toLowerCase();
  if (['false', '0', 'nu', 'nữ', 'female', 'f'].includes(val)) return false;
  return true;
};

// Chuẩn hóa ngày sinh từ Excel
const parseExcelDob = (raw: any): string | null => {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;

  if (typeof raw === 'number') {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      const mm = String(parsed.m).padStart(2, '0');
      const dd = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${mm}-${dd}`;
    }
  }

  const str = String(raw).trim();
  const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }
  return str;
};

export const UsersService = {
  // ================= NHÓM 1: CÁ NHÂN TỰ QUẢN LÝ =================

  async getMyProfile(userId: number): Promise<UserProfileResponseDTO> {
    const user = await UsersModel.findById(userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    return toUserProfileDTO(user);
  },

  async updateMyProfile(userId: number, dto: UpdateProfileDTO): Promise<UserProfileResponseDTO> {
    const existingUser = await UsersModel.findById(userId);
    if (!existingUser) throw new Error('USER_NOT_FOUND');

    // 1. Học sinh trường cấp không được tự đổi bất kỳ thông tin gì
    if (isSchoolProvidedStudent(existingUser)) {
      throw new Error('SCHOOL_STUDENT_CANNOT_EDIT');
    }

    // 2. Tất cả tài khoản đều không được tự đổi Gmail
    if (
      dto.email !== undefined &&
      dto.email !== null &&
      String(dto.email).trim() !== '' &&
      String(dto.email).trim().toLowerCase() !== (existingUser.email ?? '').toLowerCase()
    ) {
      throw new Error('EMAIL_CANNOT_BE_CHANGED');
    }

    // 3. Riêng Phụ huynh (role_id = 4) không được tự đổi số điện thoại
    const rawPhone = dto.phoneNumber !== undefined ? dto.phoneNumber : dto.phone;
    if (existingUser.role_id === 4 && rawPhone !== undefined) {
      const incomingPhone = rawPhone ? String(rawPhone).trim() : '';
      const currentPhone = (existingUser.phone_number ?? '').trim();
      if (incomingPhone !== currentPhone) {
        throw new Error('PARENT_PHONE_CANNOT_BE_CHANGED');
      }
    }

    const fieldsToUpdate: UpdateUserFields = {};

    const rawFullName = dto.fullName ?? dto.fullname;
    if (rawFullName !== undefined) {
      const cleanName = String(rawFullName).trim();
      if (!cleanName) throw new Error('Full name cannot be empty!');
      fieldsToUpdate.full_name = cleanName;
    }

    if (rawPhone !== undefined) {
      const cleanPhone = rawPhone ? String(rawPhone).trim() : null;
      if (cleanPhone) {
        const duplicate = await UsersModel.findByPhoneExcludeUser(cleanPhone, userId);
        if (duplicate) throw new Error('This phone number is already in use by another account!');
      }
      fieldsToUpdate.phone_number = cleanPhone;
    }

    if (dto.parentPhone !== undefined) {
      fieldsToUpdate.parent_phone = dto.parentPhone ? String(dto.parentPhone).trim() : null;
    }
    if (dto.avatarUrl !== undefined) {
      fieldsToUpdate.avatar_url = dto.avatarUrl ? String(dto.avatarUrl).trim() : null;
    }
    if (dto.dob !== undefined) {
      fieldsToUpdate.dob = dto.dob ? String(dto.dob).trim() : null;
    }
    if (dto.gender !== undefined) {
      fieldsToUpdate.gender = Boolean(dto.gender);
    }

    const updated = await UsersModel.updateUser(userId, fieldsToUpdate);
    if (!updated) throw new Error('Failed to update user profile!');
    return toUserProfileDTO(updated);
  },

  async changePassword(userId: number, dto: ChangePasswordDTO): Promise<void> {
    const user = await UsersModel.findById(userId);
    if (!user) throw new Error('USER_NOT_FOUND');

    const newPassword = dto.newPassword;
    if (!newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long!');
    }

    if (user.password_hash) {
      const oldPassword = dto.oldPassword || dto.currentPassword;
      if (!oldPassword) throw new Error('Please provide your current password!');

      const isMatch = await bcrypt.compare(oldPassword, user.password_hash);
      if (!isMatch) throw new Error('Current password is incorrect!');

      const isSameAsOld = await bcrypt.compare(newPassword, user.password_hash);
      if (isSameAsOld) throw new Error('New password must be different from the current password!');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await UsersModel.updatePasswordById(userId, newHash);
  },

  // Cập nhật ảnh đại diện
  async updateAvatar(userId: number, avatarUrl: string): Promise<UserProfileResponseDTO> {
    const existingUser = await UsersModel.findById(userId);
    if (!existingUser) throw new Error('USER_NOT_FOUND');

    const updated = await UsersModel.updateUser(userId, { avatar_url: avatarUrl });
    if (!updated) throw new Error('Failed to update avatar!');
    return toUserProfileDTO(updated);
  },

  // ================= NHÓM 2: ADMIN QUẢN TRỊ USER =================

  async getAllUsers(query: UserListQueryDTO) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

    const { rows, total } = await UsersModel.findAllWithFilter({
      page,
      limit,
      search: query.search?.trim(),
      roleId: query.roleId,
      isActive: query.isActive,
    });

    return {
      items: rows.map(toUserProfileDTO),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async getUserById(targetUserId: number): Promise<UserProfileResponseDTO> {
    const user = await UsersModel.findById(targetUserId);
    if (!user) throw new Error('USER_NOT_FOUND');
    return toUserProfileDTO(user);
  },

  async createUserByAdmin(dto: AdminCreateUserDTO): Promise<UserProfileResponseDTO> {
    const cleanName = dto.fullName ? String(dto.fullName).trim() : '';
    if (!cleanName) throw new Error('Full name is required!');

    const roleId = Number(dto.roleId);
    if (![1, 2, 3, 4].includes(roleId)) {
      throw new Error('Invalid roleId! Must be 1 (Admin), 2 (Teacher), 3 (Student), or 4 (Parent).');
    }

    const cleanEmail = dto.email ? String(dto.email).trim().toLowerCase() : null;
    const cleanPhone = dto.phoneNumber ? String(dto.phoneNumber).trim() : null;

    if (!cleanEmail && !cleanPhone) {
      throw new Error('Please provide at least email or phoneNumber!');
    }

    if (cleanEmail) {
      const dupEmail = await UsersModel.findByEmailExcludeUser(cleanEmail);
      if (dupEmail) throw new Error('This email is already registered!');
    }
    if (cleanPhone) {
      const dupPhone = await UsersModel.findByPhoneExcludeUser(cleanPhone);
      if (dupPhone) throw new Error('This phone number is already registered!');
    }

    let passwordHash: string | null = null;
    if (dto.password && String(dto.password).trim()) {
      if (String(dto.password).length < 6) {
        throw new Error('Password must be at least 6 characters long!');
      }
      passwordHash = await bcrypt.hash(String(dto.password), 10);
    }

    const created = await UsersModel.createUser({
      email: cleanEmail,
      phone_number: cleanPhone,
      parent_phone: dto.parentPhone ? String(dto.parentPhone).trim() : null,
      password_hash: passwordHash,
      full_name: cleanName,
      role_id: roleId,
      classroom_id: dto.classroomId !== undefined ? dto.classroomId : null,
      avatar_url: dto.avatarUrl ? String(dto.avatarUrl).trim() : null,
      dob: dto.dob ? String(dto.dob).trim() : null,
      gender: dto.gender !== undefined ? Boolean(dto.gender) : true,
      is_active: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
      must_change_password: dto.mustChangePassword ?? false,
    });

    return toUserProfileDTO(created);
  },

  async updateUserByAdmin(targetUserId: number, dto: AdminUpdateUserDTO): Promise<UserProfileResponseDTO> {
    const existing = await UsersModel.findById(targetUserId);
    if (!existing) throw new Error('USER_NOT_FOUND');

    const fieldsToUpdate: UpdateUserFields = {};

    if (dto.fullName !== undefined) {
      const cleanName = String(dto.fullName).trim();
      if (!cleanName) throw new Error('Full name cannot be empty!');
      fieldsToUpdate.full_name = cleanName;
    }

    if (dto.email !== undefined) {
      const cleanEmail = dto.email ? String(dto.email).trim().toLowerCase() : null;
      if (cleanEmail) {
        const dupEmail = await UsersModel.findByEmailExcludeUser(cleanEmail, targetUserId);
        if (dupEmail) throw new Error('This email is already in use by another account!');
      }
      fieldsToUpdate.email = cleanEmail;
    }

    if (dto.phoneNumber !== undefined) {
      const cleanPhone = dto.phoneNumber ? String(dto.phoneNumber).trim() : null;
      if (cleanPhone) {
        const dupPhone = await UsersModel.findByPhoneExcludeUser(cleanPhone, targetUserId);
        if (dupPhone) throw new Error('This phone number is already in use by another account!');
      }
      fieldsToUpdate.phone_number = cleanPhone;
    }

    if (dto.parentPhone !== undefined) {
      fieldsToUpdate.parent_phone = dto.parentPhone ? String(dto.parentPhone).trim() : null;
    }

    if (dto.password !== undefined && dto.password !== null && String(dto.password).trim() !== '') {
      if (String(dto.password).length < 6) {
        throw new Error('Password must be at least 6 characters long!');
      }
      fieldsToUpdate.password_hash = await bcrypt.hash(String(dto.password), 10);
    }

    if (dto.roleId !== undefined) {
      const roleId = Number(dto.roleId);
      if (![1, 2, 3, 4].includes(roleId)) throw new Error('Invalid roleId!');
      fieldsToUpdate.role_id = roleId;
    }

    if (dto.classroomId !== undefined) fieldsToUpdate.classroom_id = dto.classroomId;
    if (dto.avatarUrl !== undefined) {
      fieldsToUpdate.avatar_url = dto.avatarUrl ? String(dto.avatarUrl).trim() : null;
    }
    if (dto.dob !== undefined) {
      fieldsToUpdate.dob = dto.dob ? String(dto.dob).trim() : null;
    }
    if (dto.gender !== undefined) fieldsToUpdate.gender = Boolean(dto.gender);
    if (dto.isActive !== undefined) fieldsToUpdate.is_active = Boolean(dto.isActive);
    if (dto.mustChangePassword !== undefined) {
      fieldsToUpdate.must_change_password = Boolean(dto.mustChangePassword);
    }

    const updated = await UsersModel.updateUser(targetUserId, fieldsToUpdate);
    if (!updated) throw new Error('Failed to update user!');
    return toUserProfileDTO(updated);
  },

  async softDeleteUserByAdmin(adminUserId: number, targetUserId: number): Promise<UserProfileResponseDTO> {
    if (adminUserId === targetUserId) {
      throw new Error('You cannot deactivate your own admin account!');
    }

    const existing = await UsersModel.findById(targetUserId);
    if (!existing) throw new Error('USER_NOT_FOUND');

    const deactivated = await UsersModel.softDeleteById(targetUserId);
    if (!deactivated) throw new Error('Failed to deactivate user!');
    return toUserProfileDTO(deactivated);
  },

  // ================= NHÓM 3: IMPORT HỌC SINH TỪ FILE EXCEL =================

  async importStudentsFromExcel(fileBuffer: Buffer, defaultClassroomId?: number): Promise<ImportStudentsResponseDTO> {
    const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Excel file has no sheets!');
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });

    if (rows.length === 0) {
      throw new Error('Excel file is empty!');
    }

    const createdStudents: ImportedStudentResult[] = [];
    const errors: ImportExcelErrorItem[] = [];
    const seenEmailsInFile = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2;
      const r = rows[i];

      const rawFullName = r.fullName ?? r.fullname ?? r.full_name ?? r['Họ và tên'] ?? r['Ho ten'] ?? '';
      const rawEmail = r.email ?? r.Email ?? r.gmail ?? r.Gmail ?? '';
      const rawClassId = r.classroomId ?? r.classroom_id ?? r['Mã lớp'] ?? defaultClassroomId ?? null;
      const rawParentPhone = r.parentPhone ?? r.parent_phone ?? r['SĐT phụ huynh'] ?? '';
      const rawPhone = r.phoneNumber ?? r.phone_number ?? r['SĐT'] ?? '';
      const rawDob = r.dob ?? r['Ngày sinh'] ?? '';
      const rawGender = r.gender ?? r['Giới tính'] ?? '';

      const fullName = String(rawFullName).trim();
      const email = String(rawEmail).trim().toLowerCase();

      if (!fullName || !email) {
        errors.push({
          row: rowNum,
          email,
          fullName,
          reason: 'Missing fullName or email!',
        });
        continue;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({
          row: rowNum,
          email,
          fullName,
          reason: 'Invalid email format!',
        });
        continue;
      }

      if (seenEmailsInFile.has(email)) {
        errors.push({
          row: rowNum,
          email,
          fullName,
          reason: 'Duplicate email inside Excel file!',
        });
        continue;
      }
      seenEmailsInFile.add(email);

      try {
        const existing = await UsersModel.findByEmailExcludeUser(email);
        if (existing) {
          errors.push({
            row: rowNum,
            email,
            fullName,
            reason: 'Email already exists in database!',
          });
          continue;
        }

        const tempPassword = generateTempStudentPassword();
        const passwordHash = await bcrypt.hash(tempPassword, 10);
        const classroomId =
          rawClassId !== '' && rawClassId !== null && !Number.isNaN(Number(rawClassId))
            ? Number(rawClassId)
            : null;
        const parentPhone = String(rawParentPhone).trim() || null;
        const phoneNumber = String(rawPhone).trim() || null;

        const created = await UsersModel.createUser({
          email,
          phone_number: phoneNumber,
          parent_phone: parentPhone,
          password_hash: passwordHash,
          full_name: fullName,
          role_id: 3,
          classroom_id: classroomId,
          avatar_url: null,
          dob: parseExcelDob(rawDob),
          gender: parseExcelGender(rawGender),
          is_active: true,
          must_change_password: true,
        });

        createdStudents.push({
          row: rowNum,
          id: created.id,
          fullName: created.full_name,
          email: created.email!,
          generatedPassword: tempPassword,
          classroomId: created.classroom_id,
          parentPhone: created.parent_phone,
          mustChangePassword: true,
        });
      } catch (err: any) {
        errors.push({
          row: rowNum,
          email,
          fullName,
          reason: err.message || 'Database error while inserting student!',
        });
      }
    }

    return {
      totalRows: rows.length,
      successCount: createdStudents.length,
      failedCount: errors.length,
      createdStudents,
      errors,
    };
  },

  generateStudentImportTemplate(): Buffer {
    const sampleRows = [
      {
        fullName: 'Nguyễn Minh Khang',
        email: 'khang.nm6a1@gmail.com',
        classroomId: 1,
        parentPhone: '0901234567',
        dob: '2014-05-12',
        gender: 'Nam',
      },
      {
        fullName: 'Trần Ngọc Bảo Hân',
        email: 'han.tnb6a1@gmail.com',
        classroomId: 1,
        parentPhone: '0912345678',
        dob: '2014-09-20',
        gender: 'Nữ',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  },
};