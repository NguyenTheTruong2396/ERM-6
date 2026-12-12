import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Sparkles, Loader2, Award, AlertTriangle } from 'lucide-react';
import { teacherApiService } from '../../services/teacherApiService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const StudentRoadmapDetailPage: React.FC = () => {
  const { studentId } = useParams<{ studentId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [roadmaps, setRoadmaps] = useState<any[]>([]);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!studentId) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    const [anRes, rmRes] = await Promise.all([
      teacherApiService.getStudentAnalytics(studentId),
      teacherApiService.getStaffRoadmaps({ studentId: Number(studentId), limit: 100 }),
    ]);
    if (anRes.success && anRes.data) {
      setAnalytics(anRes.data);
      setError(null);
    } else if (!silent) {
      setError(anRes.message || 'Không tải được thông tin học sinh.');
    }
    if (rmRes.success && Array.isArray(rmRes.data)) {
      setRoadmaps(rmRes.data);
    }
    if (!silent) setLoading(false);
  }, [studentId]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useRealtimeRefresh(['roadmap', 'tests', 'lessons', 'analytics', 'classes', 'users'], () => loadData(true));

  const handleToggleStatus = async (item: any) => {
    const nextStatus = item.status === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
    setUpdatingId(item.id);
    const res = await teacherApiService.updateStaffRoadmap(item.id, { status: nextStatus });
    setUpdatingId(null);
    if (res.success && res.data) {
      setRoadmaps((prev) => prev.map((r) => (r.id === item.id ? res.data : r)));
    }
  };

  const handleChangePriority = async (item: any, priorityLevel: number) => {
    setUpdatingId(item.id);
    const res = await teacherApiService.updateStaffRoadmap(item.id, { priorityLevel });
    setUpdatingId(null);
    if (res.success && res.data) {
      setRoadmaps((prev) => prev.map((r) => (r.id === item.id ? res.data : r)));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2 text-sm font-semibold">
        <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
        <span>Đang tải chi tiết lộ trình AI...</span>
      </div>
    );
  }

  const student = analytics?.student || {};
  const summary = analytics?.summary || {};
  const knowledgeGaps: any[] = analytics?.knowledgeGaps || [];

  return (
    <div className="space-y-6 font-sans pb-10 select-none">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/teacher/ai-tracking"
            className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-sky-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {student.fullName || `Học sinh #${studentId}`}
            </h1>
            <p className="text-xs text-slate-500 font-semibold">
              {student.classroomName || 'Chưa phân lớp'} • {student.email || ''}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5 mb-1">
            <Award className="w-4 h-4 text-sky-600" /> Điểm kiểm tra TB
          </div>
          <div className="text-2xl font-black text-slate-900">
            {Number(summary.averageScore ?? 0).toFixed(1)} <span className="text-xs text-slate-400">/10</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-xs font-bold text-slate-500 mb-1">Thành thạo kiến thức KC</div>
          <div className="text-2xl font-black text-emerald-600">
            {Math.round(summary.overallKcMasteryPercent ?? 0)}%
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> Lỗ hổng hiện tại
          </div>
          <div className="text-2xl font-black text-amber-600">{knowledgeGaps.length} mục</div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-sky-600" />
          <h2 className="text-base font-black text-slate-900">
            Lộ trình bổ trợ AI của học sinh ({roadmaps.length} mục)
          </h2>
        </div>

        {roadmaps.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl">
            Học sinh này chưa phát sinh lộ trình bổ trợ AI nào (cần làm bài kiểm tra cột mốc để AI đánh giá).
          </div>
        ) : (
          <div className="space-y-4">
            {roadmaps.map((rm) => {
              const isDone = rm.status === 'COMPLETED';
              const playlist: any[] = Array.isArray(rm.recommendationPlaylist) ? rm.recommendationPlaylist : [];
              return (
                <div
                  key={rm.id}
                  className={`p-5 rounded-2xl border ${
                    isDone ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50/70 border-slate-200'
                  } space-y-3`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-extrabold px-2 py-0.5 rounded bg-white border border-slate-200 text-sky-700">
                          {rm.kcCode}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">{rm.kcCategory}</span>
                        <span className="text-[11px] font-extrabold text-slate-700">
                          Thành thạo: {Math.round(Number(rm.masteryScore ?? 0) * 100)}%
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 mt-1">{rm.kcName}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={rm.priorityLevel}
                        disabled={updatingId === rm.id}
                        onChange={(e) => handleChangePriority(rm, Number(e.target.value))}
                        className="px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-xl"
                      >
                        <option value={1}>Ưu tiên 1 (Cao)</option>
                        <option value={2}>Ưu tiên 2 (Vừa)</option>
                        <option value={3}>Ưu tiên 3 (Thấp)</option>
                      </select>

                      <button
                        onClick={() => handleToggleStatus(rm)}
                        disabled={updatingId === rm.id}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                          isDone
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                        <span>{isDone ? 'Đã hoàn thành' : 'Đang ôn tập'}</span>
                      </button>
                    </div>
                  </div>

                  {playlist.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2">
                      {playlist.map((step, sIdx) => (
                        <div key={sIdx} className="p-3 bg-white rounded-xl border border-slate-200/70 text-xs">
                          <div className="flex items-center justify-between font-bold text-sky-700 mb-1">
                            <span>
                              Bước {step.step ?? sIdx + 1} • {step.actionType || 'PRACTICE'}
                            </span>
                            {step.estimatedMinutes && <span>~{step.estimatedMinutes} phút</span>}
                          </div>
                          <div className="font-extrabold text-slate-900">{step.title}</div>
                          {step.description && <p className="text-slate-500 mt-1">{step.description}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
