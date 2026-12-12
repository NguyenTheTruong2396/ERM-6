import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Eye, CheckCircle2, Clock, X, Loader2, Compass } from 'lucide-react';
import { adminApiService } from '../../services/adminApiService';
import { userService, BackendUser } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const AIRoadmapPage: React.FC = () => {
  const [roadmaps, setRoadmaps] = useState<any[]>([]);
  const [students, setStudents] = useState<BackendUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [studentFilter, setStudentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedRoadmap, setSelectedRoadmap] = useState<any | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    userService.getUsersByRole(3).then((res) => {
      if (res.success && Array.isArray(res.data)) setStudents(res.data);
    });
  }, []);

  const loadRoadmaps = async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await adminApiService.getAllRoadmaps({
      studentId: studentFilter !== 'ALL' ? Number(studentFilter) : undefined,
      status: statusFilter,
      priorityLevel: priorityFilter !== 'ALL' ? Number(priorityFilter) : undefined,
      limit: 100,
    });
    if (res.success) {
      setRoadmaps(Array.isArray(res.data) ? res.data : []);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    loadRoadmaps(false);
  }, [studentFilter, statusFilter, priorityFilter]);

  useRealtimeRefresh(['roadmap', 'analytics', 'users'], () => {
    userService.getUsersByRole(3).then((res) => {
      if (res.success && Array.isArray(res.data)) setStudents(res.data);
    });
    loadRoadmaps(true);
  });

  const handleToggleStatus = async (item: any) => {
    const nextStatus = item.status === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
    setUpdatingId(item.id);
    const res = await adminApiService.updateRoadmap(item.id, { status: nextStatus });
    setUpdatingId(null);
    if (res.success && res.data) {
      setRoadmaps((prev) => prev.map((r) => (r.id === item.id ? res.data : r)));
      if (selectedRoadmap?.id === item.id) setSelectedRoadmap(res.data);
      showToast('Đã cập nhật trạng thái lộ trình!');
    }
  };

  const handleChangePriority = async (item: any, priorityLevel: number) => {
    setUpdatingId(item.id);
    const res = await adminApiService.updateRoadmap(item.id, { priorityLevel });
    setUpdatingId(null);
    if (res.success && res.data) {
      setRoadmaps((prev) => prev.map((r) => (r.id === item.id ? res.data : r)));
      if (selectedRoadmap?.id === item.id) setSelectedRoadmap(res.data);
      showToast('Đã cập nhật mức độ ưu tiên!');
    }
  };

  const filtered = roadmaps.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (r.studentFullName || '').toLowerCase().includes(q) ||
      (r.studentEmail || '').toLowerCase().includes(q) ||
      (r.kcName || '').toLowerCase().includes(q) ||
      (r.kcCode || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Lộ trình AI học sinh</h1>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-lg p-3 flex flex-wrap gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo học sinh, email hoặc mã/tên KC..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md focus:outline-none"
          />
        </div>

        <select
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
        >
          <option value="ALL">Tất cả học sinh</option>
          {students.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.fullName}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="IN_PROGRESS">Đang ôn tập</option>
          <option value="COMPLETED">Đã hoàn thành</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
        >
          <option value="ALL">Tất cả mức ưu tiên</option>
          <option value="1">Ưu tiên 1 (Cao)</option>
          <option value="2">Ưu tiên 2 (Vừa)</option>
          <option value="3">Ưu tiên 3 (Thấp)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        {loading ? (
          <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang tải danh sách lộ trình AI...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
            <Compass className="w-7 h-7 text-slate-300" />
            <span>Chưa có lộ trình AI nào phù hợp.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Học sinh</th>
                  <th className="py-3 px-4 font-semibold">Kiến thức cần bổ trợ</th>
                  <th className="py-3 px-4 font-semibold">Thành thạo</th>
                  <th className="py-3 px-4 font-semibold">Ưu tiên</th>
                  <th className="py-3 px-4 font-semibold">Trạng thái</th>
                  <th className="py-3 px-4 font-semibold text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((rm) => {
                  const isDone = rm.status === 'COMPLETED';
                  return (
                    <tr key={rm.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {rm.studentFullName || `Học sinh #${rm.studentId}`}
                        </div>
                        <div className="text-[11px] text-slate-400">{rm.studentEmail || '-'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{rm.kcName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {rm.kcCode} • {rm.kcCategory}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {Math.round(Number(rm.masteryScore ?? 0) * 100)}%
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={rm.priorityLevel}
                          disabled={updatingId === rm.id}
                          onChange={(e) => handleChangePriority(rm, Number(e.target.value))}
                          className="px-2 py-1 border rounded bg-white text-xs"
                        >
                          <option value={1}>Cao (1)</option>
                          <option value={2}>Vừa (2)</option>
                          <option value={3}>Thấp (3)</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleToggleStatus(rm)}
                          disabled={updatingId === rm.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {isDone ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          <span>{isDone ? 'Đã xong' : 'Đang ôn'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setSelectedRoadmap(rm)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Playlist ({(rm.recommendationPlaylist || []).length})</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Playlist Chi tiết */}
      {selectedRoadmap &&
        createPortal(
          <div
            onClick={() => setSelectedRoadmap(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 border border-slate-200 shadow-2xl text-xs"
            >
              <div className="flex justify-between items-center border-b pb-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">{selectedRoadmap.kcName}</h3>
                  <p className="text-slate-500">
                    {selectedRoadmap.studentFullName || `HS #${selectedRoadmap.studentId}`} •{' '}
                    {selectedRoadmap.kcCode}
                  </p>
                </div>
                <button onClick={() => setSelectedRoadmap(null)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {(selectedRoadmap.recommendationPlaylist || []).length === 0 ? (
                <div className="py-6 text-center text-slate-400">Chưa có danh sách chặng rèn luyện.</div>
              ) : (
                <div className="space-y-2.5">
                  {(selectedRoadmap.recommendationPlaylist || []).map((step: any, idx: number) => (
                    <div key={idx} className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1">
                      <div className="flex justify-between font-bold text-slate-700">
                        <span>
                          Bước {step.step ?? idx + 1} • {step.actionType}
                        </span>
                        {step.estimatedMinutes && <span>~{step.estimatedMinutes} phút</span>}
                      </div>
                      <div className="font-semibold text-slate-900">{step.title}</div>
                      {step.description && <p className="text-slate-600">{step.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[10000] bg-slate-900 text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
