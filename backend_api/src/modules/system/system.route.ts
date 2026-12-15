import { Router } from 'express';
import { SystemController } from './system.controller';
import { authenticateToken, authorizeRoles } from '../../shared/middlewares/auth.middleware';

const router = Router();
const ADMIN_ROLE_ID = 1;

// Public endpoint cho client lấy cấu hình hiển thị chung (theme, logo, defaultTimeExam...)
router.get('/public', SystemController.getPublicSettings);

// Các endpoint quản trị hệ thống yêu cầu đăng nhập + quyền Admin
router.use(authenticateToken);
router.get('/', authorizeRoles(ADMIN_ROLE_ID), SystemController.getSettings);
router.patch('/', authorizeRoles(ADMIN_ROLE_ID), SystemController.updateSettings);
router.put('/', authorizeRoles(ADMIN_ROLE_ID), SystemController.updateSettings);

export default router;
