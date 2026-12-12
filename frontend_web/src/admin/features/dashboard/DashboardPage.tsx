import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, GraduationCap, BookOpen, HelpCircle, ArrowUpRight, AlertTriangle, Loader2
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminApiService } from '../../services/adminApiService';
import { userService } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const DashboardPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [scoreDist, setScoreDist] = useState<any>(null);
  const [gaps, setGaps] = useState<any[]>([]);
  const [studentCount, setStudentCount] = useState(0);
  const [teacherCount, setTeacherCount] = useState(0);
  const [questionCount, setQuestionCount] = useState(0);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [ovRes, sdRes, gapRes, stRes, tcRes, qRes] = await Promise.all([
      adminApiService.getOverview(),
      adminApiService.getScoreDistribution(),
      adminApiService.getKnowledgeGaps({ limit: 5 }),
      userService.getUsersByRole(3),
      userService.getUsersByRole(2),
      adminApiService.getQuestions({ page: 1, limit: 1 }),
    ]);
    if (ovRes.success) setOverview(ovRes.data);
    if (sdRes.success) setScoreDist(sdRes.data);
    if (gapRes.success && gapRes.data?.items) setGaps(gapRes.data.items);
    if (stRes.success && Array.isArray(stRes.data)) setStudentCount(stRes.data.length);
    if (tcRes.success && Array.isArray(tcRes.data)) setTeacherCount(tcRes.data.length);
    if (qRes.success && qRes.pagination) setQuestionCount(qRes.pagination.total ?? 0);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useRealtimeRefresh(
    ['classes', 'users', 'questions', 'tests', 'lessons', 'analytics', 'roadmap', 'family'],
    () => load(true),
  );

  const summary = overview?.summary || {};
  const unitProgress: any[] = overview?.unitProgress || [];
  const gradeBands = scoreDist?.gradeBands || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Dashboard Tổng quan</h1>
        <div className="text-xs text-slate-400">Cập nhật: {new Date().toLocaleDateString('vi-VN')}</div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-xs font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-slate-700" />
          <span>Đang đồng bộ số liệu toàn trường từ Backend...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Tổng học sinh</span>
                <Users className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
                {studentCount || summary.totalStudents || 0}
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Giáo viên & Lớp học</span>
                <GraduationCap className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
                {teacherCount} GV • {summary.totalClasses ?? 0} Lớp
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Ngân hàng câu hỏi</span>
                <HelpCircle className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
                {questionCount} câu
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Điểm kiểm tra TB</span>
                <BookOpen className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-2 tracking-tight">
                {Number(summary.averageScore ?? 0).toFixed(1)} đ{' '}
                <span className="text-xs font-normal text-slate-400">({summary.totalExamsTaken ?? 0} lượt)</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-lg p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Tiến độ học tập các Unit toàn trường</h3>
                <Link to="/admin/classes" className="text-xs text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1">
                  Xem lớp học <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {unitProgress.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">Chưa có dữ liệu tiến độ bài học.</div>
              ) : (
                <div className="space-y-3">
                  {unitProgress.slice(0, 8).map((item) => (
                    <div key={item.unitId} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">
                          {item.unitNumber ? `Unit ${item.unitNumber}: ${item.unitTitle}` : item.unitTitle}
                        </span>
                        <span className="text-slate-500">
                          {item.completedStudentsCount} HS hoàn thành ({Math.round(item.completionRate ?? 0)}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-slate-900 h-2 rounded-full"
                          style={{ width: `${Math.min(100, item.completionRate ?? 0)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/80 rounded-lg p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Phổ điểm kiểm tra</h3>
              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'Giỏi (8.0 - 10)', val: gradeBands.excellent },
                  { label: 'Khá (6.5 - 7.9)', val: gradeBands.good },
                  { label: 'Trung bình (5.0 - 6.4)', val: gradeBands.average },
                  { label: 'Yếu (< 5.0)', val: gradeBands.weak },
                ].map((b) => (
                  <div key={b.label} className="flex justify-between items-center py-1.5 border-b border-slate-100 last:border-0">
                    <span className="text-slate-600 font-medium">{b.label}</span>
                    <span className="font-semibold text-slate-900">
                      {b.val?.count ?? 0} lượt ({Math.round(b.val?.percentage ?? 0)}%)
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    Top lỗ hổng kiến thức
                  </span>
                  <Link to="/admin/ai-roadmap/students" className="text-[11px] font-medium text-sky-600 hover:underline">
                    Lộ trình AI
                  </Link>
                </div>
                {gaps.length === 0 ? (
                  <div className="text-xs text-slate-400">Chưa phát sinh lỗ hổng kiến thức.</div>
                ) : (
                  <div className="space-y-2">
                    {gaps.slice(0, 3).map((g) => (
                      <div key={g.kcId} className="p-2.5 rounded-md bg-slate-50 border border-slate-100 text-xs">
                        <div className="font-semibold text-slate-800 truncate">{g.kcName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {g.affectedStudentCount}/{g.totalStudents} HS yếu ({Number(g.failRate ?? 0).toFixed(0)}%)
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
