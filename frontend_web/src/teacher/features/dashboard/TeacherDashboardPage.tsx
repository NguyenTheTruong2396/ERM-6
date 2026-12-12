import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users, School, CheckCircle2, Award, AlertTriangle,
  ChevronRight, Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { teacherApiService } from '../../services/teacherApiService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const TeacherDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [scoreDist, setScoreDist] = useState<any>(null);
  const [gaps, setGaps] = useState<any[]>([]);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const [ovRes, sdRes, gapRes] = await Promise.all([
      teacherApiService.getAnalyticsOverview(),
      teacherApiService.getScoreDistribution(),
      teacherApiService.getKnowledgeGaps({ limit: 5 }),
    ]);
    if (!ovRes.success) {
      if (!silent) setError(ovRes.message || 'Không tải được dữ liệu tổng quan.');
    } else {
      setOverview(ovRes.data);
      setError(null);
    }
    if (sdRes.success) setScoreDist(sdRes.data);
    if (gapRes.success && gapRes.data?.items) setGaps(gapRes.data.items);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useRealtimeRefresh(
    ['classes', 'users', 'tests', 'lessons', 'analytics', 'roadmap'],
    () => load(true),
  );

  const summary = overview?.summary || {};
  const classSummaries: any[] = overview?.classSummaries || [];
  const gradeBands = scoreDist?.gradeBands || {};

  const overviewStats = [
    {
      title: 'Số lớp phụ trách',
      value: `${summary.totalClasses ?? 0} Lớp`,
      icon: School,
      color: 'text-sky-600',
      bgColor: 'bg-sky-50 border-sky-200/80',
    },
    {
      title: 'Tổng học sinh quản lý',
      value: `${summary.totalStudents ?? 0} HS`,
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50 border-blue-200/80',
    },
    {
      title: 'Tỷ lệ nộp bài trung bình',
      value: `${Math.round(summary.submissionRate ?? 0)}%`,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-50 border-emerald-200/80',
    },
    {
      title: 'Điểm trung bình các lớp',
      value: `${Number(summary.averageScore ?? 0).toFixed(1)} / 10`,
      icon: Award,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50 border-amber-200/80',
    },
  ];

  const gradeDistribution = [
    {
      label: 'Giỏi (8.0 - 10)',
      count: gradeBands.excellent?.count ?? 0,
      percentage: Math.round(gradeBands.excellent?.percentage ?? 0),
      color: 'bg-emerald-500',
    },
    {
      label: 'Khá (6.5 - 7.9)',
      count: gradeBands.good?.count ?? 0,
      percentage: Math.round(gradeBands.good?.percentage ?? 0),
      color: 'bg-sky-500',
    },
    {
      label: 'Trung bình (5.0 - 6.4)',
      count: gradeBands.average?.count ?? 0,
      percentage: Math.round(gradeBands.average?.percentage ?? 0),
      color: 'bg-amber-500',
    },
    {
      label: 'Yếu (< 5.0)',
      count: gradeBands.weak?.count ?? 0,
      percentage: Math.round(gradeBands.weak?.percentage ?? 0),
      color: 'bg-rose-500',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2 text-sm font-semibold">
        <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
        <span>Đang đồng bộ dữ liệu tổng quan từ máy chủ...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans pb-10 select-none">
      <div className="pb-2">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Dashboard Tổng quan
        </h1>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {overviewStats.map((stat, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.05 }}
            className={`p-6 rounded-2xl border ${stat.bgColor} bg-white shadow-xs space-y-3`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">{stat.title}</span>
              <div className={`p-2.5 rounded-xl ${stat.bgColor} ${stat.color}`}>
                <stat.icon className="w-5 h-5 stroke-[2]" />
              </div>
            </div>
            <div>
              <div className="text-3xl font-black text-slate-900 tracking-tight">{stat.value}</div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-2">
            <h3 className="font-extrabold text-slate-900 text-base">Thống kê phổ điểm các bài nộp</h3>
            <span className="text-xs font-bold text-slate-400">
              {scoreDist?.summary?.totalSubmissions ?? 0} lượt thi
            </span>
          </div>

          <div className="space-y-4">
            {gradeDistribution.map((item, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700">{item.label}</span>
                  <span className="text-slate-900">{item.count} lượt ({item.percentage}%)</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.percentage}%` }}
                    transition={{ duration: 0.6, delay: idx * 0.1 }}
                    className={`h-full rounded-full ${item.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2">
            <h3 className="font-extrabold text-slate-900 text-base">Lớp học phụ trách</h3>
            <button
              onClick={() => navigate('/teacher/classes')}
              className="text-xs font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1"
            >
              <span>Chi tiết</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {classSummaries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 font-medium bg-slate-50 rounded-2xl">
              Chưa được phân công lớp học nào.
            </div>
          ) : (
            <div className="space-y-3">
              {classSummaries.map((cls) => (
                <div
                  key={cls.classId}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/60 flex items-center justify-between text-xs"
                >
                  <div className="space-y-1">
                    <span className="font-extrabold text-slate-900 text-sm block">{cls.className}</span>
                    <span className="text-slate-500 font-medium block">
                      Sĩ số: {cls.studentCount} HS • Nộp bài: {Math.round(cls.submissionRate ?? 0)}%
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-sky-600 text-base block">
                      {Number(cls.averageScore ?? 0).toFixed(1)} đ
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-50 text-rose-600 rounded-2xl">
              <AlertTriangle className="w-5 h-5 stroke-[2]" />
            </div>
            <h3 className="font-extrabold text-slate-900 text-base">Lỗ hổng Kiến thức Phổ biến</h3>
          </div>

          <button
            onClick={() => navigate('/teacher/knowledge-gaps')}
            className="text-xs font-bold text-sky-600 hover:text-sky-700 hidden sm:flex items-center gap-1"
          >
            <span>Xem chi tiết lỗ hổng</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {gaps.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400 font-medium bg-slate-50 rounded-2xl">
            Chưa ghi nhận lỗ hổng kiến thức nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold">
              <thead>
                <tr className="text-slate-400">
                  <th className="pb-3 font-bold">Chương học (Unit)</th>
                  <th className="pb-3 font-bold">Lỗ hổng kiến thức</th>
                  <th className="pb-3 font-bold">Số HS vướng phải</th>
                  <th className="pb-3 font-bold">Mức độ cảnh báo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {gaps.map((item) => {
                  const level = item.severity === 'HIGH' ? 'Cao' : item.severity === 'MEDIUM' ? 'Trung bình' : 'Thấp';
                  return (
                    <tr key={`${item.kcId}-${item.classId ?? 'all'}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 font-bold text-slate-900">
                        {item.unitNumber ? `Unit ${item.unitNumber}: ${item.unitTitle || ''}` : item.unitTitle || '-'}
                      </td>
                      <td className="py-3.5 text-slate-600 font-medium">{item.kcName}</td>
                      <td className="py-3.5 font-bold text-slate-900">
                        {item.affectedStudentCount}/{item.totalStudents} HS{' '}
                        <span className="text-slate-400 font-normal">({Number(item.failRate ?? 0).toFixed(1)}%)</span>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                            item.severity === 'HIGH'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                              : item.severity === 'MEDIUM'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {level}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
