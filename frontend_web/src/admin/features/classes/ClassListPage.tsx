import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, Users, UserCheck, Trash2, X, AlertTriangle, CheckCircle2, UserPlus, Loader2, Search
} from 'lucide-react';
import { adminApiService } from '../../services/adminApiService';
import { userService, BackendUser } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const ClassListPage: React.FC = () => {
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<BackendUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSchoolYearFilter, setSelectedSchoolYearFilter] = useState<string>('ALL');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState<any>(null);
  const [selectedClassStudents, setSelectedClassStudents] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [deletingClass, setDeletingClass] = useState<any>(null);

  // Create form
  const [formName, setFormName] = useState('');
  const [formSchoolYear, setFormSchoolYear] = useState('2026-2027');
  const [formTeacherId, setFormTeacherId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Assign teacher & add student in detail modal
  const [isEditingTeacherInDetail, setIsEditingTeacherInDetail] = useState(false);
  const [selectedTeacherIdInDetail, setSelectedTeacherIdInDetail] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [addingStudentId, setAddingStudentId] = useState<number | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadAll = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const [clsRes, tchRes, stRes] = await Promise.all([
      adminApiService.getAllClasses(),
      adminApiService.getAvailableTeachers(),
      userService.getUsersByRole(3),
    ]);
    if (clsRes.success) {
      const list = Array.isArray(clsRes.data)
        ? clsRes.data
        : Array.isArray(clsRes.data?.items)
          ? clsRes.data.items
          : Array.isArray(clsRes.data?.classes)
            ? clsRes.data.classes
            : [];
      setClassrooms(list);
      setSelectedClass((prev: any) => {
        if (!prev) return null;
        return list.find((c: any) => Number(c.id) === Number(prev.id)) || prev;
      });
    } else if (!silent) {
      setError(clsRes.message || 'Không tải được danh sách lớp học.');
    }
    if (tchRes.success && Array.isArray(tchRes.data)) {
      setTeachers(tchRes.data);
    }
    if (stRes.success && Array.isArray(stRes.data)) {
      setAllStudents(stRes.data);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    loadAll(false);
  }, []);

  useRealtimeRefresh(['classes', 'users', 'analytics'], async () => {
    await loadAll(true);
    if (selectedClass?.id) {
      const res = await adminApiService.getClassStudents(selectedClass.id);
      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
          ? res.data.items
          : Array.isArray(res.data?.students)
            ? res.data.students
            : [];
      setSelectedClassStudents(list);
    }
  });

  const schoolYears = Array.from(new Set(classrooms.map((c) => c.schoolYear).filter(Boolean)));
  const filteredClassrooms = classrooms.filter(
    (c) => selectedSchoolYearFilter === 'ALL' || c.schoolYear === selectedSchoolYearFilter,
  );

  const openClassDetail = async (cls: any, resetSearch = true) => {
    setSelectedClass(cls);
    setSelectedTeacherIdInDetail(cls.teacherId ? String(cls.teacherId) : '');
    setIsEditingTeacherInDetail(false);
    if (resetSearch) {
      setStudentSearchQuery('');
    }
    setLoadingDetail(true);
    const res = await adminApiService.getClassStudents(cls.id);
    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.items)
        ? res.data.items
        : Array.isArray(res.data?.students)
          ? res.data.students
          : [];
    setSelectedClassStudents(list);
    setLoadingDetail(false);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formTeacherId) {
      showToast('Vui lòng nhập tên lớp và chọn giáo viên phụ trách.');
      return;
    }
    setSubmitting(true);
    const res = await adminApiService.createClass({
      name: formName.trim(),
      grade: 6,
      schoolYear: formSchoolYear.trim() || '2026-2027',
      teacherId: Number(formTeacherId),
    });
    setSubmitting(false);
    if (!res.success) {
      showToast(res.message || 'Tạo lớp học thất bại!');
      return;
    }
    setShowAddModal(false);
    setFormName('');
    setFormTeacherId('');
    showToast('Tạo lớp học mới thành công!');
    loadAll();
  };

  const handleAssignTeacher = async () => {
    if (!selectedClass || !selectedTeacherIdInDetail) return;
    const res = await adminApiService.assignTeacher(selectedClass.id, Number(selectedTeacherIdInDetail));
    if (!res.success) {
      showToast(res.message || 'Không thể phân công giáo viên!');
      return;
    }
    setIsEditingTeacherInDetail(false);
    showToast('Đã cập nhật giáo viên phụ trách!');
    await loadAll();
    const updatedTeacher = teachers.find((t) => String(t.id) === selectedTeacherIdInDetail);
    setSelectedClass((prev: any) =>
      prev ? { ...prev, teacherId: Number(selectedTeacherIdInDetail), teacher: updatedTeacher || prev.teacher } : null,
    );
  };

  const handleAddStudentToClass = async (studentId: number) => {
    if (!selectedClass || !studentId || addingStudentId !== null) return;
    setAddingStudentId(studentId);
    const res = await adminApiService.addStudentsToClass(selectedClass.id, [studentId]);
    setAddingStudentId(null);
    if (!res.success) {
      showToast(res.message || 'Không thể xếp học sinh vào lớp!');
      return;
    }
    showToast('Đã thêm học sinh vào lớp!');
    await Promise.all([openClassDetail(selectedClass, false), loadAll()]);
  };

  const handleRemoveStudentFromClass = async (studentId: number) => {
    if (!selectedClass) return;
    const res = await adminApiService.removeStudentFromClass(selectedClass.id, studentId);
    if (!res.success) {
      showToast(res.message || 'Không thể xóa học sinh khỏi lớp!');
      return;
    }
    showToast('Đã gỡ học sinh khỏi lớp!');
    await Promise.all([openClassDetail(selectedClass, false), loadAll()]);
  };

  const handleDeleteClass = async () => {
    if (!deletingClass) return;
    const res = await adminApiService.deleteClass(deletingClass.id);
    if (!res.success) {
      showToast(res.message || 'Không thể xóa lớp học!');
      return;
    }
    setDeletingClass(null);
    showToast('Đã xóa lớp học thành công!');
    loadAll();
  };

  const normalizeSearchText = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const existingIds = new Set(selectedClassStudents.map((s) => Number(s.id)));
  const availableStudentsToAdd = allStudents.filter((s) => !existingIds.has(Number(s.id)));
  const normalizedStudentQuery = normalizeSearchText(studentSearchQuery);
  const filteredAvailableStudents = availableStudentsToAdd.filter((s) => {
    if (!normalizedStudentQuery) return true;
    const codeText = `hs-${s.id} hs${s.id} ${s.id}`;
    const fullNameText = normalizeSearchText(s.fullName || '');
    const emailText = normalizeSearchText(s.email || '');
    const phoneText = normalizeSearchText(`${s.phoneNumber || ''} ${s.parentPhone || ''}`);
    return (
      codeText.includes(normalizedStudentQuery) ||
      fullNameText.includes(normalizedStudentQuery) ||
      emailText.includes(normalizedStudentQuery) ||
      phoneText.includes(normalizedStudentQuery)
    );
  });

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Lớp học & Phân công</h1>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={selectedSchoolYearFilter}
            onChange={(e) => setSelectedSchoolYearFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md focus:outline-none"
          >
            <option value="ALL">Tất cả năm học</option>
            {schoolYears.map((y) => (
              <option key={y} value={y}>
                Năm học {y}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo lớp mới</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-xs">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Đang tải danh sách lớp học...</span>
        </div>
      ) : filteredClassrooms.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-lg p-12 text-center text-xs text-slate-500">
          Chưa có lớp học nào. Nhấn &quot;Tạo lớp mới&quot; để khởi tạo.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClassrooms.map((cls) => (
            <div
              key={cls.id}
              className="bg-white border border-slate-200/80 rounded-lg p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{cls.name}</h2>
                    <span className="text-[11px] font-medium text-slate-400">
                      Khối {cls.grade || 6} • {cls.schoolYear}
                    </span>
                  </div>
                  <button
                    onClick={() => setDeletingClass(cls)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                    title="Xóa lớp"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-slate-600">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      GVCN: <strong className="text-slate-900">{cls.teacher?.fullName || 'Chưa phân công'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Sĩ số: <strong className="text-slate-900">{cls.studentCount ?? 0} học sinh</strong>
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => openClassDetail(cls)}
                className="w-full py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors"
              >
                Quản lý sĩ số & Giáo viên
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tạo Lớp */}
      {showAddModal &&
        createPortal(
          <div
            onClick={() => setShowAddModal(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="text-base font-semibold text-slate-900">Tạo lớp học mới</h3>
                <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateClass} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Tên lớp *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Ví dụ: 6A1"
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Năm học *</label>
                  <input
                    type="text"
                    required
                    value={formSchoolYear}
                    onChange={(e) => setFormSchoolYear(e.target.value)}
                    placeholder="2026-2027"
                    className="w-full px-3 py-2 border border-slate-200 rounded-md focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Giáo viên phụ trách *</label>
                  <select
                    required
                    value={formTeacherId}
                    onChange={(e) => setFormTeacherId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-md bg-white focus:outline-none"
                  >
                    <option value="">-- Chọn giáo viên --</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.fullName} ({t.assignedClassCount ?? 0} lớp)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-md"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-xs bg-slate-900 text-white rounded-md font-medium disabled:opacity-60"
                  >
                    {submitting ? 'Đang lưu...' : 'Tạo lớp'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Chi Tiết Lớp */}
      {selectedClass &&
        createPortal(
          <div
            onClick={() => setSelectedClass(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Lớp {selectedClass.name}</h3>
                  <p className="text-xs text-slate-500">Năm học {selectedClass.schoolYear}</p>
                </div>
                <button onClick={() => setSelectedClass(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 text-xs">
                {/* Phân công GVCN */}
                <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-500">Giáo viên phụ trách: </span>
                    <strong className="text-slate-900">{selectedClass.teacher?.fullName || 'Chưa phân công'}</strong>
                  </div>
                  {isEditingTeacherInDetail ? (
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedTeacherIdInDetail}
                        onChange={(e) => setSelectedTeacherIdInDetail(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded bg-white"
                      >
                        <option value="">-- Chọn GV --</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={String(t.id)}>
                            {t.fullName}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={handleAssignTeacher}
                        className="px-2.5 py-1 bg-slate-900 text-white rounded font-medium"
                      >
                        Lưu
                      </button>
                      <button
                        onClick={() => setIsEditingTeacherInDetail(false)}
                        className="px-2 py-1 text-slate-600 hover:bg-slate-200 rounded"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsEditingTeacherInDetail(true)}
                      className="text-sky-600 font-semibold hover:underline"
                    >
                      Đổi giáo viên
                    </button>
                  )}
                </div>

                {/* Thêm HS vào lớp (tìm theo mã, tên, email, SĐT) */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      placeholder="Tìm học sinh theo mã (VD: HS-7 hoặc 7), họ tên, email, SĐT..."
                      className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                    {studentSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setStudentSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        title="Xóa từ khóa tìm kiếm"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-lg bg-slate-50/40 overflow-hidden">
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        Học sinh có thể thêm vào lớp ({filteredAvailableStudents.length}/{availableStudentsToAdd.length})
                      </span>
                      <span>Mã HS hiển thị dạng HS-ID</span>
                    </div>
                    {filteredAvailableStudents.length === 0 ? (
                      <div className="py-5 px-3 text-center text-xs text-slate-400">
                        {availableStudentsToAdd.length === 0
                          ? 'Tất cả học sinh đều đã nằm trong lớp này.'
                          : 'Không tìm thấy học sinh phù hợp với từ khóa.'}
                      </div>
                    ) : (
                      <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white">
                        {filteredAvailableStudents.map((s) => (
                          <div
                            key={s.id}
                            className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-slate-100 text-slate-700 rounded border border-slate-200">
                                  HS-{s.id}
                                </span>
                                <span className="font-medium text-slate-800 truncate">{s.fullName}</span>
                              </div>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {s.email || 'Chưa có email'}
                                {s.parentPhone || s.phoneNumber
                                  ? ` • SĐT: ${s.parentPhone || s.phoneNumber}`
                                  : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddStudentToClass(Number(s.id))}
                              disabled={addingStudentId === Number(s.id)}
                              className="shrink-0 px-2.5 py-1.5 bg-slate-900 text-white rounded-md text-[11px] font-medium inline-flex items-center gap-1 hover:bg-slate-800 disabled:opacity-50"
                            >
                              {addingStudentId === Number(s.id) ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <UserPlus className="w-3 h-3" />
                              )}
                              <span>Thêm</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Danh sách HS */}
                {loadingDetail ? (
                  <div className="py-8 text-center text-slate-400">Đang tải danh sách học sinh...</div>
                ) : selectedClassStudents.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 bg-slate-50 rounded-lg">
                    Lớp này chưa có học sinh nào.
                  </div>
                ) : (
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-y text-slate-500">
                      <tr>
                        <th className="py-2 px-3">Họ và tên</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">SĐT Phụ huynh</th>
                        <th className="py-2 px-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedClassStudents.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{s.fullName}</td>
                          <td className="py-2.5 px-3 text-slate-600">{s.email || '-'}</td>
                          <td className="py-2.5 px-3 text-slate-600">{s.parentPhone || '-'}</td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleRemoveStudentFromClass(s.id)}
                              className="text-rose-600 hover:underline font-medium"
                            >
                              Gỡ khỏi lớp
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal Xác nhận Xóa */}
      {deletingClass &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl">
              <div className="flex items-center gap-3 text-red-600">
                <AlertTriangle className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Xác nhận xóa lớp {deletingClass.name}</h3>
                  <p className="text-xs text-slate-500">Học sinh trong lớp sẽ chuyển về trạng thái chưa xếp lớp.</p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  onClick={() => setDeletingClass(null)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md"
                >
                  Hủy
                </button>
                <button
                  onClick={handleDeleteClass}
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
