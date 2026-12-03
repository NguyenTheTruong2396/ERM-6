import { Router } from 'express';
import { ClassesController } from './classes.controller';
import { authenticateToken, authorizeRoles } from '../../shared/middlewares/auth.middleware';

const router = Router();
const ADMIN_ROLE_ID = 1;
const TEACHER_ROLE_ID = 2;
const STUDENT_ROLE_ID = 3;

router.use(authenticateToken);

// ================= NHÓM 1: ROUTE TĨNH THEO VAI TRÒ (Đặt trước /:id) =================
router.get('/teachers', authorizeRoles(ADMIN_ROLE_ID), ClassesController.getAvailableTeachers);
router.get('/my-classes', authorizeRoles(TEACHER_ROLE_ID), ClassesController.getMyTeacherClasses);
router.get('/my-class', authorizeRoles(STUDENT_ROLE_ID), ClassesController.getMyStudentClass);

// ================= NHÓM 2: QUẢN LÝ LỚP HỌC & PHÂN CÔNG GIÁO VIÊN =================
router.get('/', authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID), ClassesController.getAllClasses);
router.get('/:id', authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID), ClassesController.getClassById);
router.get(
  '/:id/students',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  ClassesController.getClassStudents
);

router.post('/', authorizeRoles(ADMIN_ROLE_ID), ClassesController.createClass);
router.put('/:id', authorizeRoles(ADMIN_ROLE_ID), ClassesController.updateClass);
router.patch('/:id', authorizeRoles(ADMIN_ROLE_ID), ClassesController.updateClass);
router.patch(
  '/:id/assign-teacher',
  authorizeRoles(ADMIN_ROLE_ID),
  ClassesController.assignTeacher
);
router.delete('/:id', authorizeRoles(ADMIN_ROLE_ID), ClassesController.deleteClass);

// ================= NHÓM 3: XẾP HỌC SINH VÀO / RA LỚP =================
router.post(
  '/:id/students',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  ClassesController.addStudents
);
router.delete(
  '/:id/students/:studentId',
  authorizeRoles(ADMIN_ROLE_ID, TEACHER_ROLE_ID),
  ClassesController.removeStudent
);

export default router;
