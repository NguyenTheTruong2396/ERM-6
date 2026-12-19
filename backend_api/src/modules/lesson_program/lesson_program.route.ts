import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth.middleware';
import { LessonProgramController } from './lesson_program.controller';

const router = Router();

// Tất cả endpoint đều yêu cầu xác thực JWT
router.use(authMiddleware);

// 1. Lấy danh sách Unit kèm tiến độ của student
router.get('/units', LessonProgramController.getUnits);

// 2. Lấy danh sách bài học theo Unit (kèm trạng thái mở khóa)
router.get('/units/:unitId/lessons', LessonProgramController.getLessonsByUnit);

// 2b. Lấy toàn bộ chuyên đề ngữ pháp tham khảo theo Unit (không khóa theo tiến độ bài)
router.get('/units/:unitId/grammar', LessonProgramController.getGrammarByUnit);

// 3. Lấy chi tiết bài học (vocab, grammar, answer_book)
router.get('/lessons/:lessonId', LessonProgramController.getLessonDetail);

// 4. Cập nhật mức độ hoàn thành bài học
router.post('/lessons/:lessonId/progress', LessonProgramController.updateProgress);

// 5. Chấm bài viết Writing bằng Qwen AI
router.post('/lessons/:lessonId/writing-check', LessonProgramController.writingCheck);

// 6. Gợi ý kiến thức & cách làm bài tập (AI + Fallback DB)
router.post('/lessons/:lessonId/hint', LessonProgramController.getActivityHint);

export default router;
