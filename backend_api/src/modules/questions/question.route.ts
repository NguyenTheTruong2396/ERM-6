import { Router } from 'express';
import { authMiddleware } from '../../shared/middlewares/auth.middleware';
// import { roleMiddleware } from '../../shared/middlewares/role.middleware';
import { QuestionController } from './question.controller';

const router = Router();

// Bắt buộc đăng nhập & chỉ dành cho Admin
router.use(authMiddleware);
// router.use(roleMiddleware(['admin'])); // Bật dòng này theo đúng tên middleware phân quyền của bạn

router.get('/', QuestionController.getAll);
router.get('/metadata', QuestionController.getMetadata);
router.get('/:id', QuestionController.getById);
router.post('/', QuestionController.create);
router.put('/:id', QuestionController.update);
router.delete('/:id', QuestionController.remove);

export default router;