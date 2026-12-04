import { Router } from 'express';
import { AnalyticsController } from './analytics.controller';
import { authenticateToken, authorizeRoles } from '../../shared/middlewares/auth.middleware';

const router = Router();
const ADMIN_ROLE_ID = 1;
const TEACHER_ROLE_ID = 2;
const STUDENT_ROLE_ID = 3;
const PARENT_ROLE_ID = 4;

router.use(authenticateToken);

// ================= NHÓM 1: DASHBOARD TỔNG QUAN & PHÂN TÍCH LỚP/TRƯỜNG (Admin, Teacher) =================
router.get(
  '/overview',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  AnalyticsController.getOverview
);

router.get(
  '/kc-mastery',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  AnalyticsController.getKcMastery
);

router.get(
  '/score-distribution',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  AnalyticsController.getScoreDistribution
);

router.get(
  '/knowledge-gaps',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  AnalyticsController.getKnowledgeGaps
);

// ================= NHÓM 2: THEO DÕI KIẾN THỨC CÁ NHÂN HỌC SINH =================
router.get(
  '/my-knowledge',
  authorizeRoles(STUDENT_ROLE_ID),
  AnalyticsController.getMyKnowledge
);

router.get(
  '/students/:studentId',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID, STUDENT_ROLE_ID, PARENT_ROLE_ID),
  AnalyticsController.getStudentAnalytics
);

export default router;
