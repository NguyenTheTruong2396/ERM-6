import { Request, Response } from 'express';
import fs from 'fs';
import * as XLSX from 'xlsx';
import { UsersService } from './users.service';
import {
  UpdateProfileDTO,
  ChangePasswordDTO,
  AdminCreateUserDTO,
  AdminUpdateUserDTO,
} from './users.dto';

export const UsersController = {
  // ================= NHÓM 1: CÁ NHÂN TỰ QUẢN LÝ =================

  async getMe(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await UsersService.getMyProfile(userId);
      return res.status(200).json({
        success: true,
        message: 'Get user profile successful!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async updateMe(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const dto: UpdateProfileDTO = req.body;
      const data = await UsersService.updateMyProfile(userId, dto);
      return res.status(200).json({
        success: true,
        message: 'Profile updated successfully!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      if (error.message === 'SCHOOL_STUDENT_CANNOT_EDIT') {
        return res.status(403).json({
          success: false,
          message: 'Tài khoản học sinh do nhà trường cấp không thể tự chỉnh sửa thông tin. Vui lòng liên hệ giáo viên chủ nhiệm hoặc nhà trường!',
        });
      }
      if (error.message === 'EMAIL_CANNOT_BE_CHANGED') {
        return res.status(403).json({
          success: false,
          message: 'Địa chỉ Gmail là định danh cố định, không thể thay đổi!',
        });
      }
      if (error.message === 'PARENT_PHONE_CANNOT_BE_CHANGED') {
        return res.status(403).json({
          success: false,
          message: 'Số điện thoại là tài khoản đăng nhập OTP của phụ huynh, không thể tự thay đổi!',
        });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  async changePassword(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const dto: ChangePasswordDTO = {
        oldPassword: req.body.oldPassword || req.body.currentPassword,
        newPassword: req.body.newPassword,
      };

      await UsersService.changePassword(userId, dto);
      return res.status(200).json({
        success: true,
        message: 'Password changed successfully!',
      });
    } catch (error: any) {
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      if (error.message === 'SCHOOL_STUDENT_CANNOT_EDIT') {
        return res.status(403).json({
          success: false,
          message: 'Tài khoản học sinh do nhà trường cấp không thể tự đổi mật khẩu. Vui lòng liên hệ giáo viên chủ nhiệm hoặc nhà trường!',
        });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // POST /api/users/me/avatar
  async uploadAvatar(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Please select an image file (.jpg, .jpeg, .png, .webp) under field name "avatar"!',
        });
      }

      const avatarUrl = `${req.protocol}://${req.get('host')}/uploads/avatars/${req.file.filename}`;
      const data = await UsersService.updateAvatar(userId, avatarUrl);

      return res.status(200).json({
        success: true,
        message: 'Avatar updated successfully!',
        data,
      });
    } catch (error: any) {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      if (error.message === 'SCHOOL_STUDENT_CANNOT_EDIT') {
        return res.status(403).json({
          success: false,
          message: 'Tài khoản học sinh do nhà trường cấp không thể tự đổi ảnh đại diện. Vui lòng liên hệ giáo viên chủ nhiệm hoặc nhà trường!',
        });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // ================= NHÓM 2: ADMIN QUẢN TRỊ USER =================

  async getAllUsers(req: Request, res: Response) {
    try {
      const { page, limit, search, roleId, isActive } = req.query;
      const data = await UsersService.getAllUsers({
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        search: search ? String(search) : undefined,
        roleId: roleId !== undefined && roleId !== '' ? Number(roleId) : undefined,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      });

      return res.status(200).json({
        success: true,
        message: 'Get users list successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async getUserById(req: Request, res: Response) {
    try {
      const targetId = Number(req.params.id);
      if (Number.isNaN(targetId)) {
        return res.status(400).json({ success: false, message: 'Invalid user ID!' });
      }

      const data = await UsersService.getUserById(targetId);
      return res.status(200).json({
        success: true,
        message: 'Get user detail successful!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createUser(req: Request, res: Response) {
    try {
      const dto: AdminCreateUserDTO = req.body;
      const data = await UsersService.createUserByAdmin(dto);
      return res.status(201).json({
        success: true,
        message: 'User created successfully!',
        data,
      });
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  async updateUser(req: Request, res: Response) {
    try {
      const targetId = Number(req.params.id);
      if (Number.isNaN(targetId)) {
        return res.status(400).json({ success: false, message: 'Invalid user ID!' });
      }

      const dto: AdminUpdateUserDTO = req.body;
      const data = await UsersService.updateUserByAdmin(targetId, dto);
      return res.status(200).json({
        success: true,
        message: 'User updated successfully!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  async deleteUser(req: Request, res: Response) {
    try {
      const adminId = req.user?.userId;
      if (!adminId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const targetId = Number(req.params.id);
      if (Number.isNaN(targetId)) {
        return res.status(400).json({ success: false, message: 'Invalid user ID!' });
      }

      const data = await UsersService.softDeleteUserByAdmin(adminId, targetId);
      return res.status(200).json({
        success: true,
        message: 'User has been deactivated (soft deleted) successfully!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'USER_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'User not found!' });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // ================= NHÓM 3: IMPORT EXCEL HỌC SINH =================

  downloadImportTemplate(_req: Request, res: Response) {
    const buffer = UsersService.generateStudentImportTemplate();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="ERM6_Student_Import_Template.xlsx"'
    );
    return res.status(200).send(buffer);
  },

  async importStudentsExcel(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Please upload an Excel file (.xlsx or .xls) under field name "file"!',
        });
      }

      const defaultClassroomId = req.body.classroomId
        ? Number(req.body.classroomId)
        : undefined;

      const data = await UsersService.importStudentsFromExcel(
        req.file.buffer,
        defaultClassroomId
      );

      // Xuất ngược ra file Excel tải về máy nếu gọi kèm ?export=excel
      if (req.query.export === 'excel') {
        const accounts =
          (data as any).createdAccounts ||
          (data as any).createdUsers ||
          (data as any).importedUsers ||
          (data as any).results ||
          [];

        const worksheet = XLSX.utils.json_to_sheet(accounts);
        worksheet['!cols'] = [
          { wch: 8 },
          { wch: 26 },
          { wch: 32 },
          { wch: 22 },
          { wch: 16 },
          { wch: 18 },
        ];
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Tai_Khoan_Hoc_Sinh');
        const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="ERM6_Created_Students_${Date.now()}.xlsx"`
        );
        return res.status(200).send(excelBuffer);
      }

      return res.status(200).json({
        success: true,
        message: `Imported ${data.successCount}/${data.totalRows} students successfully!`,
        data,
      });
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Failed to import students from Excel!',
      });
    }
  },
};