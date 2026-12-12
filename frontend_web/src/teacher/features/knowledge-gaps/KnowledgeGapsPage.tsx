import React, { useCallback, useEffect, useState } from 'react';
import { Search, Tag, Download, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { teacherApiService } from '../../services/teacherApiService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const KnowledgeGapsPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [classes, setClasses] = useState<any[]>([]);
  const [gaps, setGaps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const [clsRes, gapRes] = await Promise.all([
      teacherApiService.getMyClasses(),
      teacherApiService.getKnowledgeGaps({
        classId: classFilter !== 'ALL' ? Number(classFilter) : undefined,
        unitId: unitFilter !== 'ALL' ? Number(unitFilter) : undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        search: searchQuery.trim() || undefined,
      }),
    ]);
    if (clsRes.success && Array.isArray(clsRes.data)) setClasses(clsRes.data);
    if (gapRes.success && gapRes.data?.items) {
      setGaps(gapRes.data.items);
      setError(null);
    } else if (!gapRes.success && !silent) {
      setError(gapRes.message || 'Không tải được dữ liệu lỗ hổng kiến thức.');
    }
    if (!silent) setLoading(false);
  }, [classFilter, unitFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    load(false);
  }, [load]);

  useRealtimeRefresh(['classes', 'users', 'tests', 'lessons', 'analytics'], () => load(true));

  const categories = Array.from(new Set(gaps.map((g) => g.category).filter(Boolean)));
  const unitOptions = Array.from(
    new Map(
      gaps
        .filter((g) => g.unitId)
        .map((g) => [g.unitId, { id: g.unitId, label: g.unitNumber ? `Unit ${g.unitNumber}` : g.unitTitle }]),
    ).values(),
  );

  const exportCsv = () => {
    const header = ['Mã KC', 'Chủ đề kiến thức', 'Kỹ năng', 'Unit', 'Lớp', 'Số HS yếu', 'Sĩ số', 'Tỷ lệ (%)'];
    const rows = gaps.map((g) => [
      g.kcCode,
      `"${(g.kcName || '').replace(/"/g, '""')}"`,
      g.category,
      g.unitNumber ?? g.unitId,
      g.className || 'Tất cả',
      g.affectedStudentCount,
      g.totalStudents,
      Number(g.failRate ?? 0).toFixed(1),
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lo_hong_kien_thuc.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 font-sans pb-10 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Phân tích lỗ hổng kiến thức
        </h1>

        <button
          onClick={exportCsv}
          disabled={gaps.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all shadow-xs disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-sky-600" />
          <span>Xuất CSV</span>
        </button>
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
            placeholder="Tìm theo mã KC hoặc chủ đề kiến thức..."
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
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
        >
          <option value="ALL">Tất cả Unit</option>
          {unitOptions.map((u: any) => (
            <option key={u.id} value={String(u.id)}>
              {u.label}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
        >
          <option value="ALL">Tất cả kỹ năng</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span>Đang phân tích lỗ hổng kiến thức...</span>
        </div>
      ) : gaps.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-12 text-center text-sm text-slate-500 font-medium">
          Không ghi nhận lỗ hổng kiến thức nào theo bộ lọc hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {gaps.map((g, idx) => {
            const failRate = Number(g.failRate ?? 0);
            return (
              <motion.div
                key={`${g.kcId}-${g.classId ?? idx}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-extrabold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-100">
                        {g.kcCode}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg">
                        <Tag className="w-3 h-3" />
                        {g.category}
                      </span>
                      {g.className && (
                        <span className="text-[11px] font-bold text-slate-500">{g.className}</span>
                      )}
                    </div>
                    <h3 className="text-base font-black text-slate-900">{g.kcName}</h3>
                    <div className="text-xs text-slate-500 font-medium">
                      {g.unitNumber ? `Unit ${g.unitNumber}: ${g.unitTitle || ''}` : g.unitTitle || ''}
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-black flex-shrink-0 ${
                      g.severity === 'HIGH'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : g.severity === 'MEDIUM'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {failRate.toFixed(1)}% yếu
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-500">Học sinh dưới ngưỡng</span>
                    <span className="text-slate-900">
                      {g.affectedStudentCount} / {g.totalStudents} HS
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, failRate)}%` }}
                      className={`h-full rounded-full ${
                        g.severity === 'HIGH' ? 'bg-rose-500' : g.severity === 'MEDIUM' ? 'bg-amber-500' : 'bg-sky-500'
                      }`}
                    />
                  </div>
                </div>

                {g.recommendation && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                    {g.recommendation}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
