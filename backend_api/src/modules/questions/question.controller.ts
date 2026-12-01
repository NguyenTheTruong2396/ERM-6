import { Request, Response } from 'express';
import { QuestionService } from './question.service';
import { CreateQuestionDto, UpdateQuestionDto } from './question.dto';

function validateQuestionPayload(body: any): string | null {
  if (!body.skill || typeof body.skill !== 'string') return 'Trường skill là bắt buộc.';
  if (!body.difficulty || typeof body.difficulty !== 'string') return 'Trường difficulty là bắt buộc.';
  if (!body.questionType || typeof body.questionType !== 'string') return 'Trường questionType là bắt buộc.';
  if (!body.content || typeof body.content !== 'string' || !body.content.trim()) {
    return 'Nội dung câu hỏi (content) không được để trống.';
  }
  if (!Array.isArray(body.options) || body.options.length === 0) {
    return 'Câu hỏi phải có ít nhất 1 đáp án (options).';
  }
  const hasCorrect = body.options.some((opt: any) => Boolean(opt.isCorrect));
  if (!hasCorrect) {
    return 'Phải có ít nhất 1 đáp án đúng (isCorrect = true).';
  }
  for (const opt of body.options) {
    if (!opt.optionText || typeof opt.optionText !== 'string' || !opt.optionText.trim()) {
      return 'Nội dung đáp án (optionText) không được để trống.';
    }
  }
  return null;
}

export const QuestionController = {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const result = await QuestionService.getAllQuestions({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        unitId: req.query.unitId ? Number(req.query.unitId) : undefined,
        kcId: req.query.kcId ? Number(req.query.kcId) : undefined,
        skill: req.query.skill as string | undefined,
        difficulty: req.query.difficulty as string | undefined,
        keyword: req.query.keyword as string | undefined,
      });
      res.status(200).json({ success: true, data: result.items, pagination: result.pagination });
    } catch (error: any) {
      console.error('[Question.getAll]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  async getMetadata(req: Request, res: Response): Promise<void> {
    try {
      const metadata = await QuestionService.getMetadata();
      res.status(200).json({ success: true, data: metadata });
    } catch (error: any) {
      console.error('[Question.getMetadata]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'ID câu hỏi không hợp lệ.' });
        return;
      }
      const question = await QuestionService.getQuestionById(id);
      res.status(200).json({ success: true, data: question });
    } catch (error: any) {
      if (error.message === 'QUESTION_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy câu hỏi.' });
        return;
      }
      console.error('[Question.getById]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  async create(req: Request, res: Response): Promise<void> {
    try {
      const validationError = validateQuestionPayload(req.body);
      if (validationError) {
        res.status(400).json({ success: false, message: validationError });
        return;
      }

      const payload: CreateQuestionDto = {
        unitId: req.body.unitId ? Number(req.body.unitId) : null,
        kcId: req.body.kcId ? Number(req.body.kcId) : null,
        skill: req.body.skill.trim(),
        difficulty: req.body.difficulty.trim(),
        questionType: req.body.questionType.trim(),
        content: req.body.content.trim(),
        mediaUrl: req.body.mediaUrl || null,
        sampleAudioUrl: req.body.sampleAudioUrl || null,
        explanation: req.body.explanation || null,
        options: req.body.options.map((opt: any, idx: number) => ({
          optionText: opt.optionText.trim(),
          imageUrl: opt.imageUrl || null,
          isCorrect: Boolean(opt.isCorrect),
          orderIndex: Number.isInteger(opt.orderIndex) ? opt.orderIndex : idx + 1,
        })),
      };

      const created = await QuestionService.createQuestion(payload);
      res.status(201).json({
        success: true,
        message: 'Thêm câu hỏi thành công.',
        data: created,
      });
    } catch (error: any) {
      console.error('[Question.create]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'ID câu hỏi không hợp lệ.' });
        return;
      }

      const validationError = validateQuestionPayload(req.body);
      if (validationError) {
        res.status(400).json({ success: false, message: validationError });
        return;
      }

      const payload: UpdateQuestionDto = {
        unitId: req.body.unitId ? Number(req.body.unitId) : null,
        kcId: req.body.kcId ? Number(req.body.kcId) : null,
        skill: req.body.skill.trim(),
        difficulty: req.body.difficulty.trim(),
        questionType: req.body.questionType.trim(),
        content: req.body.content.trim(),
        mediaUrl: req.body.mediaUrl || null,
        sampleAudioUrl: req.body.sampleAudioUrl || null,
        explanation: req.body.explanation || null,
        options: req.body.options.map((opt: any, idx: number) => ({
          optionText: opt.optionText.trim(),
          imageUrl: opt.imageUrl || null,
          isCorrect: Boolean(opt.isCorrect),
          orderIndex: Number.isInteger(opt.orderIndex) ? opt.orderIndex : idx + 1,
        })),
      };

      const updated = await QuestionService.updateQuestion(id, payload);
      res.status(200).json({
        success: true,
        message: 'Cập nhật câu hỏi thành công.',
        data: updated,
      });
    } catch (error: any) {
      if (error.message === 'QUESTION_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy câu hỏi.' });
        return;
      }
      console.error('[Question.update]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'ID câu hỏi không hợp lệ.' });
        return;
      }

      await QuestionService.deleteQuestion(id);
      res.status(200).json({ success: true, message: 'Xóa câu hỏi thành công.' });
    } catch (error: any) {
      if (error.message === 'QUESTION_NOT_FOUND') {
        res.status(404).json({ success: false, message: 'Không tìm thấy câu hỏi.' });
        return;
      }
      console.error('[Question.remove]:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  },
};