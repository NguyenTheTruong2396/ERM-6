import { Router } from 'express';
import { authMiddleware, authorizeRoles } from '../../shared/middlewares/auth.middleware';
// Import middleware phân quyền của dự án nếu có (vd: roleMiddleware)
// import { roleMiddleware } from '../../shared/middlewares/role.middleware';
import { RoadmapController } from './roadmap.controller';

const router = Router();

router.use(authMiddleware);

// ─── Luồng dành cho Học sinh (Cá nhân) ───────────────────────────────────────
router.get('/me', RoadmapController.getMyRoadmap);
router.get('/me/summary', RoadmapController.getMySummary);
router.get('/me/:roadmapId', RoadmapController.getMyDetail);
router.patch('/me/:roadmapId/status', RoadmapController.updateMyStatus);

// ─── Luồng dành cho Admin & Teacher ──────────────────────────────────────────
router.use('/admin', authorizeRoles(1,2));
// Gắn thêm roleMiddleware(['admin', 'teacher']) theo đúng tên middleware phân quyền của dự án
router.get('/admin', RoadmapController.getAllForStaff);
router.get('/admin/:roadmapId', RoadmapController.getDetailForStaff);
router.patch('/admin/:roadmapId', RoadmapController.updateByStaff);

export default router;