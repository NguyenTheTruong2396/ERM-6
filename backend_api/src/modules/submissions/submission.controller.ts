import { Request, Response } from 'express';
import { SubmissionService } from './submission.service';

export const SubmissionController = {
  // ── POST /api/submissions ──────────────────────────────────────────────────
  async submitExam(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const examId = Number(req.body.examId);
      const timeSpentSeconds = Number(req.body.timeSpentSeconds ?? 0);
      const answers = req.body.answers;

      if (!Number.isInteger(examId) || examId <= 0) {
        res.status(400).json({ success: false, message: 'examId không hợp lệ.' });
        return;
      }
      if (!Array.isArray(answers)) {
        res.status(400).json({ success: false, message: 'answers phải là một mảng câu trả lời.' });
        return;
      }

      const result = await SubmissionService.submitExam(studentId, {
        examId,
        timeSpentSeconds,
        answers,
      });

      res.status(201).json({
        success: true,
        message: 'Nộp bài, chấm điểm và tạo lộ trình học tập thành công.',
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'EXAM_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy đề kiểm tra.' });
        return;
      }
      console.error('[Submission.submitExam]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/submissions/history ───────────────────────────────────────────
  async getHistory(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const data = await SubmissionService.getSubmissionHistory(studentId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('[Submission.getHistory]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/submissions/history/:historyId ────────────────────────────────
  async getHistoryDetail(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const historyId = Number(req.params.historyId);

      if (!Number.isInteger(historyId) || historyId <= 0) {
        res.status(400).json({ success: false, message: 'historyId không hợp lệ.' });
        return;
      }

      const data = await SubmissionService.getSubmissionDetail(studentId, historyId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      if (error.message === 'HISTORY_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy lịch sử bài nộp.' });
        return;
      }
      console.error('[Submission.getHistoryDetail]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },
};