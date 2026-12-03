import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth.middleware';
import { SubmissionController } from './submission.controller';

const router = Router();

router.use(authMiddleware);

// 1. Nộp bài -> chấm điểm -> lưu exam_history -> gọi Qwen 3.0 lưu lộ trình vào ai_management.roadmap
router.post('/', SubmissionController.submitExam);

// 2. Lấy danh sách lịch sử các bài đã nộp
router.get('/history', SubmissionController.getHistory);

// 3. Xem chi tiết đáp án đúng/sai và giải thích của 1 lần nộp bài
router.get('/history/:historyId', SubmissionController.getHistoryDetail);

export default router;