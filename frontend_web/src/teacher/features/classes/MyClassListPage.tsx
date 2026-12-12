import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, BookOpen, Award, ArrowRight, ChevronRight, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { teacherApiService } from '../../services/teacherApiService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const MyClassListPage: React.FC = () => {
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const [ovRes, myClsRes] = await Promise.all([
      teacherApiService.getAnalyticsOverview(),
      teacherApiService.getMyClasses(),
    ]);
    const summaries: any[] = ovRes.success && ovRes.data?.classSummaries ? ovRes.data.classSummaries : [];
    if (summaries.length > 0) {
      setClasses(summaries);
      setError(null);
    } else if (myClsRes.success && Array.isArray(myClsRes.data)) {
      setClasses(
        myClsRes.data.map((c: any) => ({
          classId: c.id,
          className: c.name,
          schoolYear: c.schoolYear,
          studentCount: c.studentCount ?? 0,
          averageScore: 0,
          submissionRate: 0,
          currentUnit: null,
          gradeDistribution: { excellent: 0, good: 0, average: 0, weak: 0 },
        })),
      );
      setError(null);
    } else if (!ovRes.success && !silent) {
      setError(ovRes.message || 'Không tải được danh sách lớp phụ trách.');
    }
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useRealtimeRefresh(['classes', 'users', 'tests', 'lessons', 'analytics'], () => load(true));

  return (
    <div className="space-y-8 font-sans pb-10 select-none">
      <div className="pb-2">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Lớp học phụ trách
        </h1>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span>Đang tải danh sách lớp...</span>
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-12 text-center text-sm text-slate-500 font-medium">
          Bạn chưa được phân công phụ trách lớp học nào.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls, idx) => {
            const dist = cls.gradeDistribution || { excellent: 0, good: 0, average: 0, weak: 0 };
            const totalBand = Math.max(1, dist.excellent + dist.good + dist.average + dist.weak);
            return (
              <motion.div
                key={cls.classId}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                whileHover={{ y: -6 }}
                className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs hover:shadow-xl hover:border-sky-200 transition-all duration-300 flex flex-col justify-between space-y-6 group"
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-xl font-black text-slate-900 group-hover:text-sky-600 transition-colors">
                        {cls.className}
                      </h2>
                      <span className="text-[11px] font-extrabold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-lg">
                        {cls.schoolYear}
                      </span>
                    </div>

                    <div className="bg-sky-50 border border-sky-100 px-3.5 py-1.5 rounded-2xl text-right">
                      <div className="text-[10px] font-black text-sky-600 uppercase tracking-wider">ĐTB Lớp</div>
                      <div className="text-xl font-black text-sky-700 leading-tight">
                        {Number(cls.averageScore ?? 0).toFixed(1)}{' '}
                        <span className="text-xs font-bold text-sky-400">/10</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="space-y-0.5">
                      <div className="text-slate-400 flex items-center gap-1 text-[11px] font-semibold">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>Sĩ số</span>
                      </div>
                      <div className="font-black text-slate-900 text-sm">{cls.studentCount} HS</div>
                    </div>

                    <div className="space-y-0.5 border-x border-slate-200/60 px-2">
                      <div className="text-slate-400 flex items-center gap-1 text-[11px] font-semibold">
                        <Award className="w-3.5 h-3.5 text-slate-400" />
                        <span>Nộp bài</span>
                      </div>
                      <div className="font-black text-slate-900 text-sm">{Math.round(cls.submissionRate ?? 0)}%</div>
                    </div>

                    <div className="space-y-0.5 pl-1">
                      <div className="text-slate-400 flex items-center gap-1 text-[11px] font-semibold">
                        <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                        <span>Đang học</span>
                      </div>
                      <div className="font-black text-slate-900 text-sm truncate">
                        {cls.currentUnit || 'Chưa cập nhật'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-slate-700">Phân bổ học lực</div>
                    <div className="grid grid-cols-4 gap-1.5 text-[11px] font-bold">
                      <span className="text-center py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100/80">
                        Giỏi: {dist.excellent}
                      </span>
                      <span className="text-center py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-100/80">
                        Khá: {dist.good}
                      </span>
                      <span className="text-center py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-100/80">
                        TB: {dist.average}
                      </span>
                      <span className="text-center py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-100/80">
                        Yếu: {dist.weak}
                      </span>
                    </div>

                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex gap-0.5 p-0.5 border border-slate-200/50">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(dist.excellent / totalBand) * 100}%` }}
                        transition={{ duration: 0.7 }}
                        className="bg-emerald-500 h-full rounded-l-full"
                      />
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(dist.good / totalBand) * 100}%` }}
                        transition={{ duration: 0.7 }}
                        className="bg-sky-500 h-full"
                      />
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(dist.average / totalBand) * 100}%` }}
                        transition={{ duration: 0.7 }}
                        className="bg-amber-500 h-full"
                      />
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(dist.weak / totalBand) * 100}%` }}
                        transition={{ duration: 0.7 }}
                        className="bg-rose-500 h-full rounded-r-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                  <Link
                    to="/teacher/knowledge-gaps"
                    className="text-slate-500 hover:text-sky-600 transition-colors flex items-center gap-1 group/link"
                  >
                    <span>Phân tích lỗi</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover/link:translate-x-1" />
                  </Link>

                  <Link
                    to="/teacher/students"
                    className="inline-flex items-center gap-2 px-4 py-2.5 font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-all shadow-xs hover:shadow-md group/btn"
                  >
                    <span>Danh sách học sinh</span>
                    <ArrowRight className="w-4 h-4 stroke-[2] transition-transform group-hover/btn:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
