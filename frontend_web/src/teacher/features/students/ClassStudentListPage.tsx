import React, { useCallback, useEffect, useState } from 'react';
import { Search, Eye, Compass, Loader2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { teacherApiService } from '../../services/teacherApiService';
import { StudentDetailModal } from './components/StudentDetailModal';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export interface RealTeacherStudent {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  parentPhone: string;
  classId: number;
  className: string;
  isActive: boolean;
}

export const ClassStudentListPage: React.FC = () => {
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<RealTeacherStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<RealTeacherStudent | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const clsRes = await teacherApiService.getMyClasses();
    if (!clsRes.success || !Array.isArray(clsRes.data)) {
      if (!silent) {
        setError(clsRes.message || 'Không tải được danh sách lớp.');
        setLoading(false);
      }
      return;
    }
    const clsList = clsRes.data;
    setClasses(clsList);

    const studentResponses = await Promise.all(
      clsList.map((c: any) => teacherApiService.getClassStudents(c.id)),
    );

    const combined: RealTeacherStudent[] = [];
    clsList.forEach((c: any, idx: number) => {
      const res = studentResponses[idx];
      const rows = Array.isArray(res?.data?.students)
        ? res.data.students
        : Array.isArray(res?.data)
          ? res.data
          : [];
      for (const s of rows) {
        combined.push({
          id: s.id,
          fullName: s.fullName || 'Học sinh',
          email: s.email || '',
          phoneNumber: s.phoneNumber || '',
          parentPhone: s.parentPhone || '',
          classId: c.id,
          className: c.name,
          isActive: s.isActive !== false,
        });
      }
    });
    setStudents(combined);
    setSelectedStudent((prev) => (prev ? combined.find((s) => s.id === prev.id) || prev : null));
    setError(null);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useRealtimeRefresh(['classes', 'users', 'family', 'profile'], () => load(true));

  const filteredStudents = students.filter((s) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      s.fullName.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.parentPhone.toLowerCase().includes(q) ||
      `hs-${s.id}`.includes(q);
    const matchClass = classFilter === 'ALL' || String(s.classId) === classFilter;
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && s.isActive) ||
      (statusFilter === 'INACTIVE' && !s.isActive);
    return matchSearch && matchClass && matchStatus;
  });

  return (
    <div className="space-y-6 font-sans pb-10 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Danh sách học sinh ({filteredStudents.length})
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
            placeholder="Tìm theo họ tên, email hoặc SĐT phụ huynh..."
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
          <option value="ACTIVE">Đang hoạt động</option>
          <option value="INACTIVE">Tạm khóa</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span>Đang tải danh sách học sinh...</span>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-12 text-center text-sm text-slate-500 font-medium flex flex-col items-center gap-2">
          <Users className="w-8 h-8 text-slate-300" />
          <span>Không tìm thấy học sinh phù hợp.</span>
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
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Email / Liên hệ</th>
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">SĐT Phụ huynh</th>
                  <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Trạng thái</th>
                  <th className="py-3.5 px-5 font-extrabold uppercase tracking-wider text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s) => (
                  <tr key={`${s.classId}-${s.id}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-black text-slate-900 text-sm">{s.fullName}</div>
                      <div className="text-[11px] font-mono text-slate-400">HS-{s.id}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 font-extrabold border border-sky-100">
                        {s.className}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">{s.email || s.phoneNumber || '-'}</td>
                    <td className="py-3.5 px-4 text-slate-600 font-semibold">{s.parentPhone || '-'}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                          s.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {s.isActive ? 'Hoạt động' : 'Tạm khóa'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-2">
                      <button
                        onClick={() => setSelectedStudent(s)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Phân tích</span>
                      </button>
                      <Link
                        to={`/teacher/ai-tracking/${s.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold border border-sky-100 transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Lộ trình AI</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      <StudentDetailModal student={selectedStudent} onClose={() => setSelectedStudent(null)} />
    </div>
  );
};
