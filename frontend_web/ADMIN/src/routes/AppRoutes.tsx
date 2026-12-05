import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout/AdminLayout';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { StudentListPage } from '../features/users/StudentListPage';
import { TeacherListPage } from '../features/users/TeacherListPage';
import { ParentListPage } from '../features/users/ParentListPage';
import { AdminListPage } from '../features/users/AdminListPage';
import { ParentStudentLinkPage } from '../features/users/ParentStudentLinkPage';
import { ClassListPage } from '../features/classes/ClassListPage';
import { QuestionListPage } from '../features/question-bank/QuestionListPage';
import { AIRoadmapPage } from '../features/ai-roadmap/AIRoadmapPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

      <Route path="/admin" element={<AdminLayout />}>
        <Route path="dashboard" element={<DashboardPage />} />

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

      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
};
