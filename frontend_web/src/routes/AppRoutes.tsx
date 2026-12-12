import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

// Shared & Auth
import { LandingPage } from '@shared/features/landing/LandingPage';
import { LoginPage } from '@shared/features/auth/LoginPage';
import { RoleGuard } from '@shared/components/RoleGuard';

// Admin Portal
import { AdminLayout } from '@admin/layouts/AdminLayout/AdminLayout';
import { DashboardPage as AdminDashboardPage } from '@admin/features/dashboard/DashboardPage';
import { StudentListPage } from '@admin/features/users/StudentListPage';
import { TeacherListPage } from '@admin/features/users/TeacherListPage';
import { ParentListPage } from '@admin/features/users/ParentListPage';
import { AdminListPage } from '@admin/features/users/AdminListPage';
import { ParentStudentLinkPage } from '@admin/features/users/ParentStudentLinkPage';
import { ClassListPage } from '@admin/features/classes/ClassListPage';
import { QuestionListPage } from '@admin/features/question-bank/QuestionListPage';
import { AIRoadmapPage } from '@admin/features/ai-roadmap/AIRoadmapPage';

// Teacher Portal
import { TeacherLayout } from '@teacher/layouts/TeacherLayout/TeacherLayout';
import { TeacherDashboardPage } from '@teacher/features/dashboard/TeacherDashboardPage';
import { MyClassListPage } from '@teacher/features/classes/MyClassListPage';
import { ClassStudentListPage } from '@teacher/features/students/ClassStudentListPage';
import { KnowledgeGapsPage } from '@teacher/features/knowledge-gaps/KnowledgeGapsPage';
import { AdaptiveRoadmapTrackerPage } from '@teacher/features/ai-tracking/AdaptiveRoadmapTrackerPage';
import { StudentRoadmapDetailPage } from '@teacher/features/ai-tracking/StudentRoadmapDetailPage';
import { TeacherProfilePage } from '@teacher/features/profile/TeacherProfilePage';

const PageWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -12 }}
    transition={{ duration: 0.25, ease: 'easeOut' }}
    className="w-full min-h-screen"
  >
    {children}
  </motion.div>
);

export const AppRoutes: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith('/admin')) {
      document.title = 'Admin Portal - Hệ thống Quản trị ERM-6';
    } else if (location.pathname.startsWith('/teacher')) {
      document.title = 'Teacher Portal - Cổng Giáo viên ERM-6';
    } else {
      document.title = 'ERM-6 Portal - Hệ thống Quản trị & Giáo viên Tiếng Anh 6';
    }
  }, [location.pathname]);

  // Chỉ animate transition ở các trang public (/, /login); giữ nguyên layout mượt mà trong /admin và /teacher
  const routeGroupKey = location.pathname.startsWith('/admin')
    ? 'admin'
    : location.pathname.startsWith('/teacher')
    ? 'teacher'
    : location.pathname;

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={routeGroupKey}>
        {/* Public Routes */}
        <Route path="/" element={<PageWrapper><LandingPage /></PageWrapper>} />
        <Route path="/login" element={<PageWrapper><LoginPage /></PageWrapper>} />
        <Route path="/register" element={<Navigate to="/login" replace />} />

        {/* CỔNG QUẢN TRỊ VIÊN (ADMIN PORTAL - roleId = 1) */}
        <Route element={<RoleGuard allowedRoleId={1} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />

            {/* Nhóm Người dùng */}
            <Route path="users/students" element={<StudentListPage />} />
            <Route path="users/teachers" element={<TeacherListPage />} />
            <Route path="users/parents" element={<ParentListPage />} />
            <Route path="users/admins" element={<AdminListPage />} />
            <Route path="users/parent-student-link" element={<ParentStudentLinkPage />} />

            {/* Lớp học */}
            <Route path="classes" element={<ClassListPage />} />

            {/* Ngân hàng câu hỏi */}
            <Route path="questions" element={<QuestionListPage />} />

            {/* Lộ trình AI */}
            <Route path="ai-roadmap" element={<Navigate to="/admin/ai-roadmap/students" replace />} />
            <Route path="ai-roadmap/students" element={<AIRoadmapPage />} />
          </Route>
        </Route>

        {/* CỔNG GIÁO VIÊN (TEACHER PORTAL - roleId = 2) */}
        <Route element={<RoleGuard allowedRoleId={2} />}>
          <Route path="/teacher" element={<TeacherLayout />}>
            <Route index element={<Navigate to="/teacher/dashboard" replace />} />
            <Route path="dashboard" element={<TeacherDashboardPage />} />
            <Route path="classes" element={<MyClassListPage />} />
            <Route path="students" element={<ClassStudentListPage />} />
            <Route path="knowledge-gaps" element={<KnowledgeGapsPage />} />
            <Route path="ai-tracking" element={<AdaptiveRoadmapTrackerPage />} />
            <Route path="ai-tracking/:studentId" element={<StudentRoadmapDetailPage />} />
            <Route path="profile" element={<TeacherProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
};
