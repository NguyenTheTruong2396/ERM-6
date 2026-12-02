import { Request, Response } from 'express';
import { TestService } from './test.service';
import { MilestoneCode } from './test.dto';

export const TestController = {
  // ── GET /api/tests/milestones ──────────────────────────────────────────────
  async getMilestones(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const milestones = await TestService.getAvailableTests(userId);
      res.status(200).json({ success: true, data: milestones });
    } catch (error: any) {
      console.error('[Test.getMilestones]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── POST /api/tests/generate ───────────────────────────────────────────────
  async generateTest(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const milestoneCode = req.body.milestoneCode as MilestoneCode;

      if (!milestoneCode) {
        res.status(400).json({ success: false, message: 'Vui lòng cung cấp milestoneCode.' });
        return;
      }

      const testPaper = await TestService.generateRandomTest(userId, milestoneCode);
      res.status(201).json({
        success: true,
        message: 'Tạo đề kiểm tra thành công.',
        data: testPaper,
      });
    } catch (error: any) {
      if (error.message === 'INVALID_MILESTONE') {
        res.status(400).json({ success: false, message: 'Mã cột mốc kiểm tra không hợp lệ.' });
        return;
      }
      if (error.message === 'MILESTONE_LOCKED') {
        res.status(403).json({
          success: false,
          message: 'Bạn chưa hoàn thành toàn bộ bài học của các Unit yêu cầu để mở đề thi này.',
        });
        return;
      }
      if (error.message === 'NO_QUESTIONS_AVAILABLE') {
        res.status(404).json({
          success: false,
          message: 'Ngân hàng câu hỏi cho các Unit này hiện chưa có dữ liệu.',
        });
        return;
      }
      console.error('[Test.generateTest]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/tests/:examId ─────────────────────────────────────────────────
  async getTestPaper(req: Request, res: Response): Promise<void> {
    try {
      const examId = Number(req.params.examId);
      if (!Number.isInteger(examId) || examId <= 0) {
        res.status(400).json({ success: false, message: 'examId không hợp lệ.' });
        return;
      }

      const testPaper = await TestService.getTestPaperById(examId);
      res.status(200).json({ success: true, data: testPaper });
    } catch (error: any) {
      if (error.message === 'EXAM_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy đề thi.' });
        return;
      }
      console.error('[Test.getTestPaper]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/tests/:examId/answers ─────────────────────────────────────────
  async getAnswerKey(req: Request, res: Response): Promise<void> {
    try {
      const examId = Number(req.params.examId);
      if (!Number.isInteger(examId) || examId <= 0) {
        res.status(400).json({ success: false, message: 'examId không hợp lệ.' });
        return;
      }

      const answerKey = await TestService.getTestAnswerKey(examId);
      res.status(200).json({ success: true, data: answerKey });
    } catch (error: any) {
      if (error.message === 'EXAM_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy đề thi.' });
        return;
      }
      console.error('[Test.getAnswerKey]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── PATCH /api/tests/:examId/status ────────────────────────────────────────
  async updateStatus(req: Request, res: Response): Promise<void> {
    try {
      const examId = Number(req.params.examId);
      const isActive = Boolean(req.body.isActive);

      if (!Number.isInteger(examId) || examId <= 0) {
        res.status(400).json({ success: false, message: 'examId không hợp lệ.' });
        return;
      }

      await TestService.toggleExamStatus(examId, isActive);
      res.status(200).json({
        success: true,
        message: isActive ? 'Đã kích hoạt đề thi.' : 'Đã đóng đề thi.',
      });
    } catch (error: any) {
      if (error.message === 'EXAM_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy đề thi.' });
        return;
      }
      console.error('[Test.updateStatus]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },
};