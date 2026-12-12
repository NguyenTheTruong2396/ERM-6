import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, Search, Edit3, Trash2, Eye, X, CheckCircle2, AlertTriangle, Loader2
} from 'lucide-react';
import { adminApiService } from '../../services/adminApiService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

interface QuestionOptionForm {
  optionText: string;
  isCorrect: boolean;
}

export const QuestionListPage: React.FC = () => {
  const [questions, setQuestions] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [kcs, setKcs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Filters
  const [keyword, setKeyword] = useState('');
  const [skillFilter, setSkillFilter] = useState('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');

  // Modals
  const [viewingQuestion, setViewingQuestion] = useState<any>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<any>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form
  const [formUnitId, setFormUnitId] = useState('');
  const [formKcId, setFormKcId] = useState('');
  const [formSkill, setFormSkill] = useState('GRAMMAR');
  const [formDifficulty, setFormDifficulty] = useState('KNOWLEDGE');
  const [formQuestionType, setFormQuestionType] = useState('MULTIPLE_CHOICE');
  const [formContent, setFormContent] = useState('');
  const [formExplanation, setFormExplanation] = useState('');
  const [formOptions, setFormOptions] = useState<QuestionOptionForm[]>([
    { optionText: '', isCorrect: true },
    { optionText: '', isCorrect: false },
    { optionText: '', isCorrect: false },
    { optionText: '', isCorrect: false },
  ]);
  const [saving, setSaving] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    adminApiService.getQuestionMetadata().then((res) => {
      if (res.success && res.data) {
        setUnits(res.data.units || []);
        setKcs(res.data.knowledgeComponents || []);
      }
    });
  }, []);

  const loadQuestions = async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await adminApiService.getQuestions({
      page,
      limit: 20,
      unitId: unitFilter !== 'ALL' ? Number(unitFilter) : undefined,
      skill: skillFilter,
      difficulty: difficultyFilter,
      keyword,
    });
    if (res.success) {
      setQuestions(Array.isArray(res.data) ? res.data : []);
      setTotalPages(res.pagination?.totalPages ?? 1);
      setTotalCount(res.pagination?.total ?? 0);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    loadQuestions(false);
  }, [page, unitFilter, skillFilter, difficultyFilter, keyword]);

  useRealtimeRefresh(['questions'], () => loadQuestions(true));

  const openCreateModal = () => {
    setEditingId(null);
    setFormUnitId('');
    setFormKcId('');
    setFormSkill('GRAMMAR');
    setFormDifficulty('KNOWLEDGE');
    setFormQuestionType('MULTIPLE_CHOICE');
    setFormContent('');
    setFormExplanation('');
    setFormOptions([
      { optionText: '', isCorrect: true },
      { optionText: '', isCorrect: false },
      { optionText: '', isCorrect: false },
      { optionText: '', isCorrect: false },
    ]);
    setShowFormModal(true);
  };

  const openEditModal = (q: any) => {
    setEditingId(q.id);
    setFormUnitId(q.unitId ? String(q.unitId) : '');
    setFormKcId(q.kcId ? String(q.kcId) : '');
    setFormSkill(q.skill || 'GRAMMAR');
    setFormDifficulty(q.difficulty || 'KNOWLEDGE');
    setFormQuestionType(q.questionType || 'MULTIPLE_CHOICE');
    setFormContent(q.content || '');
    setFormExplanation(q.explanation || '');
    const opts = Array.isArray(q.options) && q.options.length > 0
      ? q.options.map((o: any) => ({ optionText: o.optionText || '', isCorrect: Boolean(o.isCorrect) }))
      : [{ optionText: '', isCorrect: true }, { optionText: '', isCorrect: false }];
    setFormOptions(opts);
    setShowFormModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = formOptions
      .map((o, idx) => ({ optionText: o.optionText.trim(), isCorrect: o.isCorrect, orderIndex: idx + 1 }))
      .filter((o) => o.optionText.length > 0);
    if (!formContent.trim() || validOpts.length === 0 || !validOpts.some((o) => o.isCorrect)) {
      showToast('Vui lòng nhập nội dung câu hỏi, đáp án và chọn ít nhất 1 đáp án đúng.');
      return;
    }

    const payload = {
      unitId: formUnitId ? Number(formUnitId) : null,
      kcId: formKcId ? Number(formKcId) : null,
      skill: formSkill,
      difficulty: formDifficulty,
      questionType: formQuestionType,
      content: formContent.trim(),
      explanation: formExplanation.trim() || null,
      options: validOpts,
    };

    setSaving(true);
    const res = editingId
      ? await adminApiService.updateQuestion(editingId, payload)
      : await adminApiService.createQuestion(payload);
    setSaving(false);

    if (!res.success) {
      showToast(res.message || 'Lưu câu hỏi thất bại!');
      return;
    }
    setShowFormModal(false);
    showToast(editingId ? 'Đã cập nhật câu hỏi!' : 'Đã thêm câu hỏi mới!');
    loadQuestions();
  };

  const handleDelete = async () => {
    if (!deletingQuestion) return;
    const res = await adminApiService.deleteQuestion(deletingQuestion.id);
    if (!res.success) {
      showToast(res.message || 'Không thể xóa câu hỏi!');
      return;
    }
    setDeletingQuestion(null);
    showToast('Đã xóa câu hỏi!');
    loadQuestions();
  };

  const getUnitLabel = (unitId: number | null) => {
    if (!unitId) return '-';
    const u = units.find((x) => x.id === unitId);
    return u ? `Unit ${u.unit_number ?? u.id}: ${u.title}` : `Unit ${unitId}`;
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Ngân hàng câu hỏi ({totalCount})
          </h1>
        </div>
        <button
          onClick={openCreateModal}
          className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm câu hỏi</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-lg p-3 flex flex-wrap gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => {
              setPage(1);
              setKeyword(e.target.value);
            }}
            placeholder="Tìm theo nội dung câu hỏi..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md focus:outline-none"
          />
        </div>

        <select
          value={unitFilter}
          onChange={(e) => {
            setPage(1);
            setUnitFilter(e.target.value);
          }}
          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
        >
          <option value="ALL">Tất cả Unit</option>
          {units.map((u) => (
            <option key={u.id} value={String(u.id)}>
              {u.unit_number ? `Unit ${u.unit_number}: ${u.title}` : u.title}
            </option>
          ))}
        </select>

        <select
          value={skillFilter}
          onChange={(e) => {
            setPage(1);
            setSkillFilter(e.target.value);
          }}
          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
        >
          <option value="ALL">Tất cả kỹ năng</option>
          <option value="VOCABULARY">VOCABULARY</option>
          <option value="GRAMMAR">GRAMMAR</option>
          <option value="READING">READING</option>
          <option value="LISTENING">LISTENING</option>
          <option value="PHONETICS">PHONETICS</option>
          <option value="WRITING">WRITING</option>
        </select>

        <select
          value={difficultyFilter}
          onChange={(e) => {
            setPage(1);
            setDifficultyFilter(e.target.value);
          }}
          className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md"
        >
          <option value="ALL">Tất cả mức độ</option>
          <option value="KNOWLEDGE">KNOWLEDGE</option>
          <option value="COMPREHENSION">COMPREHENSION</option>
          <option value="APPLICATION">APPLICATION</option>
          <option value="HIGH_APPLICATION">HIGH_APPLICATION</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200/80 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        {loading ? (
          <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang tải câu hỏi...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">Không có câu hỏi nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">ID</th>
                  <th className="py-3 px-4 font-semibold">Nội dung câu hỏi</th>
                  <th className="py-3 px-4 font-semibold">Unit</th>
                  <th className="py-3 px-4 font-semibold">Kỹ năng / Mức độ</th>
                  <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {questions.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-500">#{q.id}</td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-medium text-slate-900 line-clamp-2">{q.content}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{getUnitLabel(q.unitId)}</td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold mr-1">
                        {q.skill}
                      </span>
                      <span className="inline-block px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">
                        {q.difficulty}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        onClick={() => setViewingQuestion(q)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                        title="Xem chi tiết"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEditModal(q)}
                        className="p-1.5 text-slate-500 hover:text-sky-600 rounded hover:bg-sky-50"
                        title="Sửa"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeletingQuestion(q)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50"
                        title="Xóa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="p-3 border-t flex items-center justify-between text-xs text-slate-600">
            <span>
              Trang {page} / {totalPages}
            </span>
            <div className="space-x-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 border rounded disabled:opacity-40"
              >
                Trước
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 border rounded disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Xem chi tiết */}
      {viewingQuestion &&
        createPortal(
          <div
            onClick={() => setViewingQuestion(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl text-xs"
            >
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-sm text-slate-900">Câu hỏi #{viewingQuestion.id}</h3>
                <button onClick={() => setViewingQuestion(null)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <p className="text-sm font-medium text-slate-900 whitespace-pre-line">{viewingQuestion.content}</p>
              <div className="space-y-1.5">
                {(viewingQuestion.options || []).map((o: any, idx: number) => (
                  <div
                    key={idx}
                    className={`p-2 rounded border ${
                      o.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}. {o.optionText} {o.isCorrect ? '✓' : ''}
                  </div>
                ))}
              </div>
              {viewingQuestion.explanation && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900">
                  <strong>Giải thích:</strong> {viewingQuestion.explanation}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Tạo / Sửa */}
      {showFormModal &&
        createPortal(
          <div
            onClick={() => setShowFormModal(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border border-slate-200 shadow-2xl text-xs"
            >
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-sm text-slate-900">
                  {editingId ? `Chỉnh sửa câu hỏi #${editingId}` : 'Thêm câu hỏi mới'}
                </h3>
                <button onClick={() => setShowFormModal(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">Unit</label>
                    <select
                      value={formUnitId}
                      onChange={(e) => setFormUnitId(e.target.value)}
                      className="w-full px-2.5 py-1.5 border rounded bg-white"
                    >
                      <option value="">-- Không chọn --</option>
                      {units.map((u) => (
                        <option key={u.id} value={String(u.id)}>
                          {u.unit_number ? `Unit ${u.unit_number}: ${u.title}` : u.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Kiến thức KC</label>
                    <select
                      value={formKcId}
                      onChange={(e) => setFormKcId(e.target.value)}
                      className="w-full px-2.5 py-1.5 border rounded bg-white"
                    >
                      <option value="">-- Không chọn --</option>
                      {kcs.map((k) => (
                        <option key={k.id} value={String(k.id)}>
                          {k.code} - {k.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium mb-1">Kỹ năng</label>
                    <select
                      value={formSkill}
                      onChange={(e) => setFormSkill(e.target.value)}
                      className="w-full px-2.5 py-1.5 border rounded bg-white"
                    >
                      <option value="GRAMMAR">GRAMMAR</option>
                      <option value="VOCABULARY">VOCABULARY</option>
                      <option value="READING">READING</option>
                      <option value="LISTENING">LISTENING</option>
                      <option value="PHONETICS">PHONETICS</option>
                      <option value="WRITING">WRITING</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Độ khó</label>
                    <select
                      value={formDifficulty}
                      onChange={(e) => setFormDifficulty(e.target.value)}
                      className="w-full px-2.5 py-1.5 border rounded bg-white"
                    >
                      <option value="KNOWLEDGE">KNOWLEDGE</option>
                      <option value="COMPREHENSION">COMPREHENSION</option>
                      <option value="APPLICATION">APPLICATION</option>
                      <option value="HIGH_APPLICATION">HIGH_APPLICATION</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Loại</label>
                    <select
                      value={formQuestionType}
                      onChange={(e) => setFormQuestionType(e.target.value)}
                      className="w-full px-2.5 py-1.5 border rounded bg-white"
                    >
                      <option value="MULTIPLE_CHOICE">MULTIPLE_CHOICE</option>
                      <option value="TRUE_FALSE">TRUE_FALSE</option>
                      <option value="FILL_IN_THE_BLANK">FILL_IN_THE_BLANK</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-medium mb-1">Nội dung câu hỏi *</label>
                  <textarea
                    required
                    rows={3}
                    value={formContent}
                    onChange={(e) => setFormContent(e.target.value)}
                    className="w-full px-3 py-2 border rounded"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="font-medium">Đáp án (tích chọn đáp án đúng) *</label>
                    <button
                      type="button"
                      onClick={() => setFormOptions((prev) => [...prev, { optionText: '', isCorrect: false }])}
                      className="text-sky-600 font-semibold hover:underline"
                    >
                      + Thêm đáp án
                    </button>
                  </div>
                  {formOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={opt.isCorrect}
                        onChange={(e) => {
                          const next = [...formOptions];
                          next[idx].isCorrect = e.target.checked;
                          setFormOptions(next);
                        }}
                      />
                      <input
                        type="text"
                        value={opt.optionText}
                        onChange={(e) => {
                          const next = [...formOptions];
                          next[idx].optionText = e.target.value;
                          setFormOptions(next);
                        }}
                        placeholder={`Đáp án ${String.fromCharCode(65 + idx)}`}
                        className="flex-1 px-2.5 py-1.5 border rounded"
                      />
                      {formOptions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setFormOptions((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block font-medium mb-1">Giải thích đáp án</label>
                  <textarea
                    rows={2}
                    value={formExplanation}
                    onChange={(e) => setFormExplanation(e.target.value)}
                    className="w-full px-3 py-1.5 border rounded"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-1.5 bg-slate-900 text-white rounded font-medium disabled:opacity-50"
                  >
                    {saving ? 'Đang lưu...' : 'Lưu câu hỏi'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Xác nhận Xóa */}
      {deletingQuestion &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl">
              <div className="flex items-center gap-3 text-red-600">
                <AlertTriangle className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Xóa câu hỏi #{deletingQuestion.id}?</h3>
                  <p className="text-xs text-slate-500">Hành động này không thể hoàn tác.</p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  onClick={() => setDeletingQuestion(null)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md"
                >
                  Hủy
                </button>
                <button
                  onClick={handleDelete}
                  className="px-3.5 py-1.5 text-xs bg-red-600 text-white rounded-md font-medium"
                >
                  Xóa ngay
                </button>
              </div>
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
