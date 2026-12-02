import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth.middleware';
import { TestController } from './test.controller';

const router = Router();

router.use(authMiddleware);

// 1. Lấy danh sách các cột mốc kiểm tra (U1-3, U4-6, U7-9, U10-12, Tổng hợp U1-12) và trạng thái mở khóa
router.get('/milestones', TestController.getMilestones);

// 2. Tạo đề ngẫu nhiên 50 câu cá nhân hóa cho user hiện tại
router.post('/generate', TestController.generateTest);

// 3. Lấy lại nội dung đề thi theo examId (ẩn đáp án đúng)
router.get('/:examId', TestController.getTestPaper);

// 4. Lấy bộ đáp án chuẩn tương ứng của đề thi theo đúng thứ tự câu 1..50
router.get('/:examId/answers', TestController.getAnswerKey);

// 5. Cập nhật trạng thái đóng/mở đề thi (is_active)
router.patch('/:examId/status', TestController.updateStatus);

export default router;