import { Router } from 'express';
import { authMiddleware, authorizeRoles } from '../../shared/middlewares/auth.middleware';
import { QuestionController } from './question.controller';

const router = Router();

// Bắt buộc đăng nhập & chỉ dành cho Admin
router.use(authMiddleware);
router.use(authorizeRoles(1, 2));

router.get('/', QuestionController.getAll);
router.get('/metadata', QuestionController.getMetadata);
router.get('/:id', QuestionController.getById);
router.post('/', QuestionController.create);
router.put('/:id', QuestionController.update);
router.delete('/:id', QuestionController.remove);

export default router;