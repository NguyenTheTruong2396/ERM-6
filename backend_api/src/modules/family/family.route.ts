import { Router } from 'express';
import { FamilyController } from './family.controller';
import { authenticateToken, authorizeRoles } from '../../shared/middlewares/auth.middleware';

const router = Router();

router.use(authenticateToken);

// ================= NHÓM 1: ADMIN TOÀN QUYỀN QUẢN LÝ LIÊN KẾT =================
router.get('/links', authorizeRoles(1), FamilyController.getAllLinks);
router.post('/links', authorizeRoles(1), FamilyController.createLink);
router.patch('/links/:id/status', authorizeRoles(1), FamilyController.updateLinkStatus);
router.delete('/links/:id', authorizeRoles(1), FamilyController.deleteLink);
router.post('/auto-link', authorizeRoles(1), FamilyController.autoLinkByPhone);

// ================= NHÓM 2: PHỤ HUYNH & HỌC SINH CHỈ XEM =================
router.get('/my-children', authorizeRoles(4), FamilyController.getMyChildren);
router.get('/my-parents', authorizeRoles(3), FamilyController.getMyParents);

export default router;