import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { teacherApiService } from '../../services/teacherApiService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

interface StudentTrackerRow {
  studentId: number;
  studentName: string;
  studentEmail: string;
  classId: number;
  className: string;
  roadmapCount: number;
  inProgressCount: number;
  avgMasteryPercent: number;
  highestPriority: number;
}

export const AdaptiveRoadmapTrackerPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEED_SUPPORT' | 'MASTERED'>('ALL');
  const [classes, setClasses] = useState<any[]>([]);
  const [rows, setRows] = useState<StudentTrackerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const [clsRes, rmRes] = await Promise.all([
      teacherApiService.getMyClasses(),
      teacherApiService.getStaffRoadmaps({ limit: 200 }),
    ]);
    if (!clsRes.success) {
      if (!silent) {
        setError(clsRes.message || 'Không tải được dữ liệu lộ trình.');
        setLoading(false);
      }
      return;
    }
    const clsList: any[] = Array.isArray(clsRes.data) ? clsRes.data : [];
    setClasses(clsList);

    const studentReplies = await Promise.all(
      clsList.map((c: any) => teacherApiService.getClassStudents(c.id)),
    );

    const roadmapItems: any[] = Array.isArray(rmRes.data) ? rmRes.data : [];
    const roadmapsByStudent = new Map<number, any[]>();
    for (const r of roadmapItems) {
      const sid = Number(r.studentId);
      if (!roadmapsByStudent.has(sid)) roadmapsByStudent.set(sid, []);
      roadmapsByStudent.get(sid)!.push(r);
    }

    const built: StudentTrackerRow[] = [];
    clsList.forEach((c: any, idx: number) => {
      const stList = Array.isArray(studentReplies[idx]?.data?.students)
        ? studentReplies[idx].data.students
        : Array.isArray(studentReplies[idx]?.data)
          ? studentReplies[idx].data
          : [];
      for (const s of stList) {
        const items = roadmapsByStudent.get(Number(s.id)) || [];
        const inProg = items.filter((i) => i.status !== 'COMPLETED').length;
        const avgM =
          items.length > 0
            ? (items.reduce((acc, i) => acc + Number(i.masteryScore ?? 0), 0) / items.length) * 100
            : 0;
        const topP = items.length > 0 ? Math.min(...items.map((i) => Number(i.priorityLevel ?? 3))) : 3;
        built.push({
          studentId: s.id,
          studentName: s.fullName || 'Học sinh',
          studentEmail: s.email || '',
          classId: c.id,
          className: c.name,
          roadmapCount: items.length,
          inProgressCount: inProg,
          avgMasteryPercent: Math.round(avgM),
          highestPriority: topP,
        });
      }
    });

    setRows(built);
    setError(null);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useRealtimeRefresh(['classes', 'users', 'roadmap', 'tests', 'analytics'], () => load(true));

  const filtered = rows.filter((r) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      r.studentName.toLowerCase().includes(q) ||
      `hs-${r.studentId}`.includes(q) ||
      r.studentEmail.toLowerCase().includes(q);
    const matchClass = classFilter === 'ALL' || String(r.classId) === classFilter;
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'NEED_SUPPORT' && r.inProgressCount > 0) ||
      (statusFilter === 'MASTERED' && r.inProgressCount === 0);
    return matchSearch && matchClass && matchStatus;
  });

  return (
    <div className="space-y-6 font-sans pb-10 select-none">
      <div className="pb-2">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Lộ trình AI cá nhân hóa
        </h1>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc mã học sinh..."
            className="w-full pl-10 pr-4 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500"
          />
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
        >
          <option value="ALL">Tất cả lớp phụ trách</option>
          {classes.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="NEED_SUPPORT">Đang có mục cần ôn</option>
          <option value="MASTERED">Đã hoàn thành / Chưa có lộ trình</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span>Đang đồng bộ lộ trình AI của học sinh...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-12 text-center text-sm text-slate-500 font-medium">
          Chưa có dữ liệu học sinh phù hợp.
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-200/80 rounded-3xl shadow-xs overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500">
                <tr>
                  <th className="py-3.5 px-5 font-extrabold uppercase tracking-wider">Học sinh</th>
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Lớp</th>
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Số mục AI</th>
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Mức thành thạo TB</th>
                  <th className="py-3.5 px-5 font-extrabold uppercase tracking-wider text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={`${item.classId}-${item.studentId}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-black text-slate-900 text-sm">{item.studentName}</div>
                      <div className="text-[11px] font-mono text-slate-400">HS-{item.studentId}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 font-extrabold border border-sky-100">
                        {item.className}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold">
                      {item.roadmapCount === 0 ? (
                        <span className="text-slate-400">Chưa phát sinh lộ trình</span>
                      ) : (
                        <span className={item.inProgressCount > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                          {item.inProgressCount} đang ôn / {item.roadmapCount} tổng mục
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {item.roadmapCount === 0 ? (
                        <span className="text-slate-400">--</span>
                      ) : (
                        <span className="font-black text-sky-700">{item.avgMasteryPercent}%</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Link
                        to={`/teacher/ai-tracking/${item.studentId}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem & Điều chỉnh</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
};
