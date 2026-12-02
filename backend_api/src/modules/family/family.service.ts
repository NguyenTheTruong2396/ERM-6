import { UsersModel } from '../users/users.model';
import { FamilyModel } from './family.model';
import {
  AdminCreateLinkDTO,
  FamilyLinkResponseDTO,
  LinkListQueryDTO,
  toFamilyLinkDTO,
} from './family.dto';

export const FamilyService = {
  // ================= NHÓM 1: ADMIN QUẢN TRỊ LIÊN KẾT =================

  async getAllLinks(query: LinkListQueryDTO) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

    const { rows, total } = await FamilyModel.findAllWithFilter({
      page,
      limit,
      search: query.search?.trim(),
      status: query.status,
      parentId: query.parentId,
      studentId: query.studentId,
    });

    return {
      items: rows.map(toFamilyLinkDTO),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async createLinkByAdmin(dto: AdminCreateLinkDTO): Promise<FamilyLinkResponseDTO> {
    const parentId = Number(dto.parentId);
    const studentId = Number(dto.studentId);

    if (!parentId || !studentId || Number.isNaN(parentId) || Number.isNaN(studentId)) {
      throw new Error('Vui lòng cung cấp hợp lệ parentId và studentId!');
    }

    const parent = await UsersModel.findById(parentId);
    if (!parent) throw new Error('Không tìm thấy tài khoản phụ huynh!');
    if (parent.role_id !== 4) {
      throw new Error('Tài khoản được chọn không phải vai trò Phụ huynh (roleId = 4)!');
    }

    const student = await UsersModel.findById(studentId);
    if (!student) throw new Error('Không tìm thấy tài khoản học sinh!');
    if (student.role_id !== 3) {
      throw new Error('Tài khoản được chọn không phải vai trò Học sinh (roleId = 3)!');
    }

    const existingLink = await FamilyModel.findByParentAndStudent(parentId, studentId);
    if (existingLink) {
      throw new Error('Phụ huynh và học sinh này đã được liên kết từ trước!');
    }

    const created = await FamilyModel.createLink(parentId, studentId, dto.status ?? true);
    return toFamilyLinkDTO(created);
  },

  async updateLinkStatus(linkId: number, status: boolean): Promise<FamilyLinkResponseDTO> {
    const updated = await FamilyModel.updateStatus(linkId, status);
    if (!updated) throw new Error('LINK_NOT_FOUND');
    return toFamilyLinkDTO(updated);
  },

  async deleteLink(linkId: number): Promise<void> {
    const deleted = await FamilyModel.deleteById(linkId);
    if (!deleted) throw new Error('LINK_NOT_FOUND');
  },

  // Tự động quét và liên kết tất cả cặp Phụ huynh - Học sinh khớp SĐT phụ huynh
  async autoSyncLinksByPhone(): Promise<{ newlyLinkedCount: number }> {
    const count = await FamilyModel.autoLinkByParentPhone();
    return { newlyLinkedCount: count };
  },

  // ================= NHÓM 2: PHỤ HUYNH & HỌC SINH CHỈ XEM =================

  // Phụ huynh xem danh sách con đang liên kết với mình
  async getMyChildren(parentUserId: number): Promise<FamilyLinkResponseDTO[]> {
    const parent = await UsersModel.findById(parentUserId);
    if (!parent) throw new Error('USER_NOT_FOUND');
    if (parent.role_id !== 4) {
      throw new Error('Chỉ tài khoản Phụ huynh mới có thể xem danh sách con!');
    }

    const { rows } = await FamilyModel.findAllWithFilter({
      page: 1,
      limit: 50,
      parentId: parentUserId,
      status: true,
    });
    return rows.map(toFamilyLinkDTO);
  },

  // Học sinh xem danh sách phụ huynh đã liên kết với mình
  async getMyParents(studentUserId: number): Promise<FamilyLinkResponseDTO[]> {
    const student = await UsersModel.findById(studentUserId);
    if (!student) throw new Error('USER_NOT_FOUND');
    if (student.role_id !== 3) {
      throw new Error('Chỉ tài khoản Học sinh mới có thể xem danh sách phụ huynh!');
    }

    const { rows } = await FamilyModel.findAllWithFilter({
      page: 1,
      limit: 20,
      studentId: studentUserId,
      status: true,
    });
    return rows.map(toFamilyLinkDTO);
  },
};