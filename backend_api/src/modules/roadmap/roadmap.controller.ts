import { Request, Response } from 'express';
import { RoadmapService } from './roadmap.service';
import { RoadmapStatus } from './roadmap.dto';

export const RoadmapController = {
  // ── GET /api/roadmap/me ────────────────────────────────────────────────────
  async getMyRoadmap(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const data = await RoadmapService.getMyRoadmap(studentId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('[Roadmap.getMyRoadmap]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/roadmap/me/summary ────────────────────────────────────────────
  async getMySummary(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const summary = await RoadmapService.getMyRoadmapSummary(studentId);
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      console.error('[Roadmap.getMySummary]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/roadmap/me/:roadmapId ─────────────────────────────────────────
  async getMyDetail(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const roadmapId = Number(req.params.roadmapId);

      if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
        res.status(400).json({ success: false, message: 'roadmapId không hợp lệ.' });
        return;
      }

      const detail = await RoadmapService.getMyRoadmapDetail(studentId, roadmapId);
      res.status(200).json({ success: true, data: detail });
    } catch (error: any) {
      if (error.message === 'ROADMAP_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy mục lộ trình.' });
        return;
      }
      console.error('[Roadmap.getMyDetail]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── PATCH /api/roadmap/me/:roadmapId/status ────────────────────────────────
  async updateMyStatus(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const roadmapId = Number(req.params.roadmapId);
      const status = req.body.status as RoadmapStatus;

      if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
        res.status(400).json({ success: false, message: 'roadmapId không hợp lệ.' });
        return;
      }
      if (status !== 'IN_PROGRESS' && status !== 'COMPLETED') {
        res.status(400).json({
          success: false,
          message: 'Trạng thái chỉ chấp nhận IN_PROGRESS hoặc COMPLETED.',
        });
        return;
      }

      await RoadmapService.updateMyRoadmapStatus(studentId, roadmapId, status);
      res.status(200).json({
        success: true,
        message: 'Cập nhật trạng thái mục lộ trình thành công.',
      });
    } catch (error: any) {
      if (error.message === 'ROADMAP_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy mục lộ trình.' });
        return;
      }
      console.error('[Roadmap.updateMyStatus]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/roadmap/admin ─────────────────────────────────────────────────
  async getAllForStaff(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
      const kcId = req.query.kcId ? Number(req.query.kcId) : undefined;
      const status = req.query.status as RoadmapStatus | undefined;
      const priorityLevel = req.query.priorityLevel
        ? Number(req.query.priorityLevel)
        : undefined;
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;

      const result = await RoadmapService.getAllRoadmapsForStaff({
        studentId,
        kcId,
        status,
        priorityLevel,
        page,
        limit,
      });

      res.status(200).json({ success: true, ...result });
    } catch (error: any) {
      console.error('[Roadmap.getAllForStaff]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/roadmap/admin/:roadmapId ──────────────────────────────────────
  async getDetailForStaff(req: Request, res: Response): Promise<void> {
    try {
      const roadmapId = Number(req.params.roadmapId);
      if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
        res.status(400).json({ success: false, message: 'roadmapId không hợp lệ.' });
        return;
      }

      const detail = await RoadmapService.getRoadmapDetailForStaff(roadmapId);
      res.status(200).json({ success: true, data: detail });
    } catch (error: any) {
      if (error.message === 'ROADMAP_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy mục lộ trình.' });
        return;
      }
      console.error('[Roadmap.getDetailForStaff]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── PATCH /api/roadmap/admin/:roadmapId ────────────────────────────────────
  async updateByStaff(req: Request, res: Response): Promise<void> {
    try {
      const roadmapId = Number(req.params.roadmapId);
      if (!Number.isInteger(roadmapId) || roadmapId <= 0) {
        res.status(400).json({ success: false, message: 'roadmapId không hợp lệ.' });
        return;
      }

      const { priorityLevel, status, recommendationPlaylist } = req.body;

      if (
        priorityLevel !== undefined &&
        (![1, 2, 3].includes(Number(priorityLevel)))
      ) {
        res.status(400).json({
          success: false,
          message: 'priorityLevel phải nằm trong khoảng 1 đến 3.',
        });
        return;
      }

      if (
        status !== undefined &&
        status !== 'IN_PROGRESS' &&
        status !== 'COMPLETED'
      ) {
        res.status(400).json({
          success: false,
          message: 'status chỉ chấp nhận IN_PROGRESS hoặc COMPLETED.',
        });
        return;
      }

      const updated = await RoadmapService.updateRoadmapByStaff(roadmapId, {
        priorityLevel: priorityLevel !== undefined ? Number(priorityLevel) : undefined,
        status,
        recommendationPlaylist,
      });

      res.status(200).json({
        success: true,
        message: 'Đã cập nhật lộ trình học tập.',
        data: updated,
      });
    } catch (error: any) {
      if (error.message === 'NO_FIELDS_TO_UPDATE') {
        res.status(400).json({ success: false, message: 'Không có trường dữ liệu nào cần cập nhật.' });
        return;
      }
      if (error.message === 'ROADMAP_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy mục lộ trình.' });
        return;
      }
      console.error('[Roadmap.updateByStaff]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },
};