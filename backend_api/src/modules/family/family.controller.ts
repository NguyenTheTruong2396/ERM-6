import { Request, Response } from 'express';
import { FamilyService } from './family.service';
import { AdminCreateLinkDTO } from './family.dto';

export const FamilyController = {
  // ================= NHÓM 1: ADMIN QUẢN TRỊ LIÊN KẾT =================

  // GET /api/family/links
  async getAllLinks(req: Request, res: Response) {
    try {
      const { page, limit, search, status, parentId, studentId } = req.query;
      const data = await FamilyService.getAllLinks({
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        search: search ? String(search) : undefined,
        status: status === 'true' ? true : status === 'false' ? false : undefined,
        parentId: parentId ? Number(parentId) : undefined,
        studentId: studentId ? Number(studentId) : undefined,
      });

      return res.status(200).json({
        success: true,
        message: 'Get parent-student links successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // POST /api/family/links
  async createLink(req: Request, res: Response) {
    try {
      const dto: AdminCreateLinkDTO = req.body;
      const data = await FamilyService.createLinkByAdmin(dto);
      return res.status(201).json({
        success: true,
        message: 'Parent-student link created successfully!',
        data,
      });
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // PATCH /api/family/links/:id/status
  async updateLinkStatus(req: Request, res: Response) {
    try {
      const linkId = Number(req.params.id);
      if (Number.isNaN(linkId)) {
        return res.status(400).json({ success: false, message: 'Invalid link ID!' });
      }

      if (typeof req.body.status !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'Field "status" must be a boolean (true or false)!',
        });
      }

      const data = await FamilyService.updateLinkStatus(linkId, req.body.status);
      return res.status(200).json({
        success: true,
        message: req.body.status
          ? 'Parent-student link approved/activated!'
          : 'Parent-student link deactivated!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'LINK_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'Parent-student link not found!' });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // DELETE /api/family/links/:id
  async deleteLink(req: Request, res: Response) {
    try {
      const linkId = Number(req.params.id);
      if (Number.isNaN(linkId)) {
        return res.status(400).json({ success: false, message: 'Invalid link ID!' });
      }

      await FamilyService.deleteLink(linkId);
      return res.status(200).json({
        success: true,
        message: 'Parent-student link deleted successfully!',
      });
    } catch (error: any) {
      if (error.message === 'LINK_NOT_FOUND') {
        return res.status(404).json({ success: false, message: 'Parent-student link not found!' });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // POST /api/family/auto-link
  async autoLinkByPhone(_req: Request, res: Response) {
    try {
      const data = await FamilyService.autoSyncLinksByPhone();
      return res.status(200).json({
        success: true,
        message: `Đã tự động liên kết thành công ${data.newlyLinkedCount} cặp phụ huynh - học sinh!`,
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // ================= NHÓM 2: PHỤ HUYNH & HỌC SINH TỰ QUẢN LÝ =================

  // GET /api/family/my-children
  async getMyChildren(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await FamilyService.getMyChildren(userId);
      return res.status(200).json({
        success: true,
        message: 'Get linked children successful!',
        data,
      });
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  // GET /api/family/my-parents
  async getMyParents(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await FamilyService.getMyParents(userId);
      return res.status(200).json({
        success: true,
        message: 'Get linked parents successful!',
        data,
      });
    } catch (error: any) {
      return res.status(400).json({ success: false, message: error.message });
    }
  },
};