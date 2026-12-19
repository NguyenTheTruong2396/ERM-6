import { Request, Response } from 'express';
import { LessonProgramService } from './lesson_program.service';

export const LessonProgramController = {

  // ── GET /api/lesson-program/units ──────────────────────────────────────────

  async getUnits(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.user!.userId;
      const units = await LessonProgramService.getUnits(studentId);

      res.status(200).json({ success: true, data: units });
    } catch (error: any) {
      console.error('[LessonProgram.getUnits]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/lesson-program/units/:unitId/lessons ─────────────────────────

  async getLessonsByUnit(req: Request, res: Response): Promise<void> {
    try {
      const unitId = Number(req.params.unitId);
      const studentId = req.user!.userId;

      if (!Number.isInteger(unitId) || unitId <= 0) {
        res.status(400).json({ success: false, message: 'unitId không hợp lệ.' });
        return;
      }

      const lessons = await LessonProgramService.getLessonsByUnit(unitId, studentId);
      res.status(200).json({ success: true, data: lessons });
    } catch (error: any) {
      console.error('[LessonProgram.getLessonsByUnit]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/lesson_program/units/:unitId/grammar ─────────────────────────

  async getGrammarByUnit(req: Request, res: Response): Promise<void> {
    try {
      const unitId = Number(req.params.unitId);

      if (!Number.isInteger(unitId) || unitId <= 0) {
        res.status(400).json({ success: false, message: 'unitId không hợp lệ.' });
        return;
      }

      const grammar = await LessonProgramService.getGrammarByUnit(unitId);
      res.status(200).json({ success: true, data: grammar });
    } catch (error: any) {
      console.error('[LessonProgram.getGrammarByUnit]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── GET /api/lesson-program/lessons/:lessonId ─────────────────────────────

  async getLessonDetail(req: Request, res: Response): Promise<void> {
    try {
      const lessonId = Number(req.params.lessonId);
      const studentId = req.user!.userId;

      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ success: false, message: 'lessonId không hợp lệ.' });
        return;
      }

      const detail = await LessonProgramService.getLessonDetail(lessonId, studentId);
      res.status(200).json({ success: true, data: detail });
    } catch (error: any) {
      if (error.message === 'LESSON_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Bài học không tồn tại.' });
        return;
      }
      console.error('[LessonProgram.getLessonDetail]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── POST /api/lesson-program/lessons/:lessonId/progress ───────────────────

  async updateProgress(req: Request, res: Response): Promise<void> {
    try {
      const lessonId = Number(req.params.lessonId);
      const studentId = req.user!.userId;
      const progressPercent = Number(req.body.progressPercent);

      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ success: false, message: 'lessonId không hợp lệ.' });
        return;
      }
      if (!Number.isInteger(progressPercent) || progressPercent < 0 || progressPercent > 100) {
        res.status(400).json({ success: false, message: 'progressPercent phải là số nguyên từ 0 đến 100.' });
        return;
      }

      const result = await LessonProgramService.updateProgress(studentId, lessonId, progressPercent);
      res.status(200).json({
        success: true,
        message: result.isCompleted
          ? 'Chúc mừng! Bạn đã hoàn thành bài học này.'
          : 'Đã cập nhật tiến độ bài học.',
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'LESSON_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Bài học không tồn tại.' });
        return;
      }
      console.error('[LessonProgram.updateProgress]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  // ── POST /api/lesson-program/lessons/:lessonId/writing-check ──────────────

  async writingCheck(req: Request, res: Response): Promise<void> {
    try {
      const lessonId = Number(req.params.lessonId);
      const content: string = (req.body.content || '').trim();
      const prompt: string | undefined = req.body.prompt;

      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ success: false, message: 'lessonId không hợp lệ.' });
        return;
      }
      if (!content || content.length < 5) {
        res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung bài viết (tối thiểu 5 ký tự).' });
        return;
      }
      if (content.length > 3000) {
        res.status(400).json({ success: false, message: 'Bài viết quá dài (tối đa 3000 ký tự).' });
        return;
      }

      const result = await LessonProgramService.checkWriting(lessonId, content, prompt);
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      if (error.message === 'LESSON_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Bài học không tồn tại.' });
        return;
      }

      const isTimeout = error.name === 'AbortError';
      console.error('[LessonProgram.writingCheck]:', error);
      res.status(isTimeout ? 504 : 500).json({
        success: false,
        message: isTimeout
          ? 'AI phản hồi quá thời gian quy định. Vui lòng thử lại.'
          : 'Lỗi hệ thống khi chấm bài viết.',
        error: error.message,
      });
    }
  },

  // ── POST /api/lesson_program/lessons/:lessonId/hint ──────────────────────

  async getActivityHint(req: Request, res: Response): Promise<void> {
    try {
      const lessonId = Number(req.params.lessonId);
      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ success: false, message: 'lessonId không hợp lệ.' });
        return;
      }

      const { activityNumber, activityType, instruction, questionText } = req.body || {};
      const data = await LessonProgramService.getActivityHint(lessonId, {
        activityNumber: activityNumber !== undefined ? Number(activityNumber) : undefined,
        activityType: activityType ? String(activityType) : undefined,
        instruction: instruction ? String(instruction) : undefined,
        questionText: questionText ? String(questionText) : undefined,
      });

      res.status(200).json({ success: true, data });
    } catch (error: any) {
      if (error.message === 'LESSON_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Bài học không tồn tại.' });
        return;
      }
      console.error('[LessonProgram.getActivityHint]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },
};
