import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Phone, BookOpen, Award, AlertTriangle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { teacherApiService } from '../../../services/teacherApiService';
import { RealTeacherStudent } from '../ClassStudentListPage';
import { useRealtimeRefresh } from '../../../services/realtimeService';

interface StudentDetailModalProps {
  student: RealTeacherStudent | null;
  onClose: () => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({ student, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (silent = false) => {
    if (!student) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const res = await teacherApiService.getStudentAnalytics(student.id);
    if (res.success && res.data) {
      setAnalytics(res.data);
      setError(null);
    } else if (!silent) {
      setError(res.message || 'Không tải được dữ liệu phân tích học sinh.');
    }
    if (!silent) setLoading(false);
  }, [student?.id]);

  useEffect(() => {
    loadAnalytics(false);
  }, [loadAnalytics]);

  useRealtimeRefresh(['tests', 'lessons', 'analytics', 'roadmap', 'classes', 'users'], () => {
    if (student) loadAnalytics(true);
  });

  if (!student) return null;

  const words = student.fullName.trim().split(' ');
  const initials =
    words.length >= 2
      ? (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase()
      : student.fullName.slice(0, 2).toUpperCase();

  const summary = analytics?.summary || {};
  const skillBreakdown: any[] = analytics?.skillBreakdown || [];
  const knowledgeGaps: any[] = analytics?.knowledgeGaps || [];
  const recentExams: any[] = analytics?.recentExams || [];

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-[9998] flex items-center justify-center p-4 font-sans select-none"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-slate-200/90 shadow-2xl overflow-hidden"
        >
          <div className="p-6 border-b border-slate-100 flex items-center justify-between flex-shrink-0 bg-white">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-sky-50 text-sky-700 font-black text-sm flex items-center justify-center border border-sky-100">
                {initials}
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">{student.fullName}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                    HS-{student.id}
                  </span>
                  <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-100">
                    {student.className}
                  </span>
                  {student.parentPhone && (
                    <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {student.parentPhone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-6 text-xs">
            {loading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-slate-500 font-semibold">
                <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
                <span>Đang tải hồ sơ năng lực học sinh...</span>
              </div>
            ) : error ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{error}</div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100">
                    <div className="text-sky-600 font-bold flex items-center gap-1.5 mb-1">
                      <Award className="w-4 h-4" /> Điểm TB
                    </div>
                    <div className="text-xl font-black text-sky-800">
                      {Number(summary.averageScore ?? 0).toFixed(1)}{' '}
                      <span className="text-xs font-semibold text-sky-500">/10</span>
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div className="text-slate-500 font-bold flex items-center gap-1.5 mb-1">
                      <BookOpen className="w-4 h-4" /> Bài học SGK
                    </div>
                    <div className="text-xl font-black text-slate-900">
                      {summary.completedLessons ?? 0}/{summary.totalLessons ?? 0}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100">
                    <div className="text-amber-700 font-bold flex items-center gap-1.5 mb-1">
                      <AlertTriangle className="w-4 h-4" /> Lỗ hổng KC
                    </div>
                    <div className="text-xl font-black text-amber-800">{knowledgeGaps.length} mục</div>
                  </div>
                </div>

                {skillBreakdown.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="font-extrabold text-slate-900 text-sm">Phân bổ kỹ năng</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      {skillBreakdown.map((sk) => (
                        <div key={sk.category} className="p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                          <div className="flex justify-between font-bold mb-1.5">
                            <span className="text-slate-700">{sk.category}</span>
                            <span className="text-sky-700">{Math.round(sk.masteryPercentage ?? 0)}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, sk.masteryPercentage ?? 0)}%` }}
                              className="h-full bg-sky-500 rounded-full"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h3 className="font-extrabold text-slate-900 text-sm">Lịch sử kiểm tra gần đây</h3>
                  {recentExams.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 text-slate-500 text-center">
                      Học sinh chưa có bài kiểm tra nào.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {recentExams.map((ex) => (
                        <div
                          key={ex.examHistoryId}
                          className="p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between"
                        >
                          <div>
                            <div className="font-extrabold text-slate-900">{ex.examTitle}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Đúng {ex.totalCorrect} / {ex.totalCorrect + ex.totalWrong} câu •{' '}
                              {Math.round((ex.timeSpentSeconds ?? 0) / 60)} phút •{' '}
                              {ex.submittedAt ? new Date(ex.submittedAt).toLocaleString('vi-VN') : ''}
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-xl bg-sky-50 text-sky-700 font-black text-sm border border-sky-100">
                            {Number(ex.score ?? 0).toFixed(1)}đ
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
};
