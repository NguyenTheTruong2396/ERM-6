import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  FileSpreadsheet, Plus, Search, Eye, Edit3, Lock, Unlock, Trash2, X, AlertTriangle, CheckCircle2, Loader2
} from 'lucide-react';
import { userService, BackendUser, formatDateVN } from '../../services/userService';
import { ImportExcelModal } from './components/ImportExcelModal';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

interface StudentRow {
  rawId: number;
  id: string;
  code: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  phoneNumber: string;
  parentPhone: string;
  dob: string;
  gender: 'true' | 'false' | '';
  newPassword?: string;
  className: string;
  classId: number | null;
  progress: {
    completedUnits: number;
    totalUnits: number;
    percentage: number;
  } | null;
  status: 'ACTIVE' | 'LOCKED';
  createdAt: string;
}

const getInitials = (name: string, fallback = 'HS') => {
  const words = name.trim().split(' ').filter(Boolean);
  if (words.length >= 2) {
    return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
  }
  return name ? name.slice(0, 2).toUpperCase() : fallback;
};

const mapBackendStudent = (u: BackendUser): StudentRow => {
  const cId = u.classroomId ?? null;
  const cName = u.classroom?.name || (cId ? `Lớp 6A${cId}` : 'Chưa xếp lớp');
  const formattedDob = u.dob ? String(u.dob).split('T')[0] : '';
  const formattedGender =
    u.gender === true ? 'true' : u.gender === false ? 'false' : '';

  return {
    rawId: u.id,
    id: String(u.id),
    code: `HS2026-${String(u.id).padStart(4, '0')}`,
    name: u.fullName || 'Chưa cập nhật',
    email: u.email || '',
    avatarUrl: u.avatarUrl || null,
    phoneNumber: u.phoneNumber || '',
    parentPhone: u.parentPhone || '',
    dob: formattedDob,
    gender: formattedGender,
    newPassword: '',
    className: cName,
    classId: cId,
    progress: cId ? { completedUnits: 0, totalUnits: 12, percentage: 0 } : null,
    status: u.isActive === false ? 'LOCKED' : 'ACTIVE',
    createdAt: u.createdAt ? formatDateVN(u.createdAt) : formatDateVN(new Date().toISOString()),
  };
};

export const StudentListPage: React.FC = () => {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'LOCKED'>('ALL');
  const [classFilter, setClassFilter] = useState<'ALL' | 'UNASSIGNED'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [selectedStudent, setSelectedStudent] = useState<StudentRow | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [lockingStudent, setLockingStudent] = useState<StudentRow | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentRow | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newClassId, setNewClassId] = useState<string>('');
  const [newPhone, setNewPhone] = useState('');
  const [newParentPhone, setNewParentPhone] = useState('');
  const [newDob, setNewDob] = useState('');
  const [newGender, setNewGender] = useState<'true' | 'false' | ''>('true');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const fetchStudents = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    const res = await userService.getUsersByRole(3);
    if (!silent) setIsLoading(false);
    if (res.success && res.data) {
      setStudents(res.data.map(mapBackendStudent));
    } else if (!silent) {
      showToast(res.message || 'Không thể tải danh sách học sinh!');
    }
  }, []);

  useEffect(() => {
    fetchStudents(false);
  }, [fetchStudents]);

  useRealtimeRefresh(['users', 'classes', 'family', 'profile'], () => fetchStudents(true));

  const handleConfirmToggleLock = async () => {
    if (!lockingStudent) return;
    const nextActive = lockingStudent.status === 'LOCKED';
    setIsSubmitting(true);
    const res = await userService.updateUser(lockingStudent.rawId, { isActive: nextActive });
    setIsSubmitting(false);

    if (res.success) {
      const actionText = nextActive ? 'mở khóa' : 'khóa';
      showToast(`Đã ${actionText} tài khoản học sinh "${lockingStudent.name}" thành công!`);
      setLockingStudent(null);
      fetchStudents();
    } else {
      showToast(res.message || 'Thao tác thất bại!');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setIsSubmitting(true);
    const res = await userService.deleteUser(deletingStudent.rawId);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã xóa học sinh "${deletingStudent.name}" thành công!`);
      setDeletingStudent(null);
      fetchStudents();
    } else {
      showToast(res.message || 'Xóa học sinh thất bại!');
    }
  };

  const handleCreateStudent = async () => {
    if (!newName.trim() || !newEmail.trim()) {
      showToast('Vui lòng nhập đầy đủ họ tên và email học sinh!');
      return;
    }
    if (newPassword.trim() && newPassword.trim().length < 6) {
      showToast('Mật khẩu khởi tạo phải có ít nhất 6 ký tự!');
      return;
    }

    setIsSubmitting(true);
    const res = await userService.createUser({
      fullName: newName.trim(),
      email: newEmail.trim(),
      password: newPassword.trim() || '123456',
      phoneNumber: newPhone.trim() || null,
      parentPhone: newParentPhone.trim() || null,
      dob: newDob || null,
      gender: newGender === '' ? null : newGender === 'true',
      roleId: 3,
      classroomId: newClassId ? Number(newClassId) : null,
    });
    setIsSubmitting(false);

    if (res.success) {
      setShowAddModal(false);
      showToast(`Đã thêm học sinh "${newName.trim()}" thành công!`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewParentPhone('');
      setNewDob('');
      setNewGender('true');
      setNewClassId('');
      fetchStudents();
    } else {
      showToast(res.message || 'Thêm học sinh thất bại!');
    }
  };

  const handleUpdateStudent = async () => {
    if (!editingStudent) return;
    if (!editingStudent.name.trim()) {
      showToast('Họ và tên học sinh không được để trống!');
      return;
    }

    setIsSubmitting(true);
    const payload: any = {
      fullName: editingStudent.name.trim(),
      email: editingStudent.email.trim() || null,
      phoneNumber: editingStudent.phoneNumber.trim() || null,
      parentPhone: editingStudent.parentPhone.trim() || null,
      dob: editingStudent.dob || null,
      gender: editingStudent.gender === '' ? null : editingStudent.gender === 'true',
      classroomId: editingStudent.classId,
    };

    if (editingStudent.newPassword && editingStudent.newPassword.trim().length > 0) {
      if (editingStudent.newPassword.trim().length < 6) {
        setIsSubmitting(false);
        showToast('Mật khẩu mới phải có ít nhất 6 ký tự!');
        return;
      }
      payload.password = editingStudent.newPassword.trim();
    }

    const res = await userService.updateUser(editingStudent.rawId, payload);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã cập nhật thông tin học sinh "${editingStudent.name}" thành công!`);
      setEditingStudent(null);
      fetchStudents();
    } else {
      showToast(res.message || 'Cập nhật thất bại!');
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.parentPhone.includes(searchQuery);

    const matchesStatus = statusFilter === 'ALL' ? true : s.status === statusFilter;
    const matchesClass = classFilter === 'ALL' ? true : s.classId === null;
    return matchesSearch && matchesStatus && matchesClass;
  });

  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage) || 1;
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const activeCount = students.filter((s) => s.status === 'ACTIVE').length;
  const assignedCount = students.filter((s) => s.classId !== null).length;
  const unassignedCount = students.filter((s) => s.classId === null).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Học sinh</h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-slate-500 stroke-[1.5]" />
            <span>Nhập từ Excel</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
            <span>Thêm học sinh</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Tổng học sinh lớp 6</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{students.length}</div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Đang hoạt động</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{activeCount}</div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Đã vào lớp</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{assignedCount}</div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Chưa xếp lớp</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{unassignedCount}</div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-slate-200/80 rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Filter Bar */}
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-md text-xs font-medium text-slate-600 self-start">
            <button
              onClick={() => { setStatusFilter('ALL'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded transition-all ${statusFilter === 'ALL' ? 'bg-white text-slate-900 font-semibold shadow-sm' : 'hover:text-slate-900'}`}
            >
              Tất cả ({students.length})
            </button>
            <button
              onClick={() => { setStatusFilter('ACTIVE'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded transition-all ${statusFilter === 'ACTIVE' ? 'bg-white text-slate-900 font-semibold shadow-sm' : 'hover:text-slate-900'}`}
            >
              Hoạt động ({activeCount})
            </button>
            <button
              onClick={() => { setStatusFilter('LOCKED'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded transition-all ${statusFilter === 'LOCKED' ? 'bg-white text-slate-900 font-semibold shadow-sm' : 'hover:text-slate-900'}`}
            >
              Đã khóa ({students.length - activeCount})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 stroke-[1.5]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="Tìm tên, email, SĐT phụ huynh..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
              />
            </div>

            <div className="w-full sm:w-auto">
              <select
                value={classFilter}
                onChange={(e) => { setClassFilter(e.target.value as 'ALL' | 'UNASSIGNED'); setCurrentPage(1); }}
                className="w-full sm:w-auto text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-3 py-1.5 focus:outline-none focus:border-slate-400 shadow-sm cursor-pointer"
              >
                <option value="ALL">Lớp: Tất cả các lớp</option>
                <option value="UNASSIGNED">Lớp: Chưa xếp lớp</option>
              </select>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-4 w-32">Mã ID</th>
                <th className="py-3 px-4 min-w-[200px]">Học sinh</th>
                <th className="py-3 px-4 w-32">Lớp</th>
                <th className="py-3 px-4 w-36">SĐT Phụ huynh</th>
                <th className="py-3 px-4 w-32">Ngày sinh</th>
                <th className="py-3 px-4 w-32">Trạng thái</th>
                <th className="py-3 px-4 w-32">Ngày tham gia</th>
                <th className="py-3 px-4 text-right pr-6 w-36">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Đang tải dữ liệu học sinh từ máy chủ...
                    </span>
                  </td>
                </tr>
              ) : paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Không tìm thấy học sinh nào phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((student) => {
                  const initials = getInitials(student.name, 'HS');

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/60 transition-colors group">
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 font-medium whitespace-nowrap">
                        {student.code}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center justify-center border border-slate-200 flex-shrink-0 overflow-hidden">
                            {student.avatarUrl ? (
                              <img
                                src={student.avatarUrl}
                                alt={student.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  if (e.currentTarget.parentElement) {
                                    e.currentTarget.parentElement.textContent = initials;
                                  }
                                }}
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          <div>
                            <div className={`font-medium ${student.status === 'LOCKED' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                              {student.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">{student.email || 'Chưa có email'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700 whitespace-nowrap">
                        {student.className}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono whitespace-nowrap">
                        {student.parentPhone || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono whitespace-nowrap">
                        {student.dob ? formatDateVN(student.dob) : '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {student.status === 'ACTIVE' ? (
                          <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0"></span>
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-slate-400 font-medium whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 flex-shrink-0"></span>
                            Đã khóa
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 font-mono whitespace-nowrap">{student.createdAt}</td>

                      <td className="py-3.5 px-4 text-right pr-6 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => setSelectedStudent(student)}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300 transition-all shadow-sm"
                            title="Xem chi tiết"
                          >
                            <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>

                          <button
                            onClick={() => setEditingStudent({ ...student, newPassword: '' })}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
                            title="Chỉnh sửa đầy đủ thông tin"
                          >
                            <Edit3 className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>

                          <button
                            onClick={() => setLockingStudent(student)}
                            className={`w-7 h-7 inline-flex items-center justify-center border rounded transition-all shadow-sm ${student.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-200/80 hover:bg-emerald-100 hover:border-emerald-300'
                              : 'bg-red-50 text-red-600 border-red-200/80 hover:bg-red-100 hover:border-red-300'
                              }`}
                            title={student.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                          >
                            {student.status === 'ACTIVE' ? (
                              <Unlock className="w-3.5 h-3.5 stroke-[1.75]" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                            )}
                          </button>

                          <button
                            onClick={() => setDeletingStudent(student)}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all shadow-sm"
                            title="Xóa học sinh"
                          >
                            <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang */}
        <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="w-full sm:w-auto text-center sm:text-left">
            Hiển thị <span className="font-semibold text-slate-900">{filteredStudents.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}</span> đến <span className="font-semibold text-slate-900">{Math.min(currentPage * itemsPerPage, filteredStudents.length)}</span> của <span className="font-semibold text-slate-900">{filteredStudents.length}</span> học sinh
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className={`px-2.5 py-1.5 border border-slate-200 rounded text-xs font-medium transition-colors ${currentPage === 1 ? 'text-slate-300 cursor-not-allowed bg-slate-50' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              Trước
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1.5 border rounded font-medium text-xs transition-all ${currentPage === page ? 'border-slate-900 bg-slate-900 text-white shadow-sm' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
              >
                {page}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className={`px-2.5 py-1.5 border border-slate-200 rounded text-xs font-medium transition-colors ${currentPage === totalPages ? 'text-slate-300 cursor-not-allowed bg-slate-50' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              Sau
            </button>
          </div>
        </div>
      </div>

      {/* TOAST */}
      {toastMessage && createPortal(
        <div className="fixed bottom-5 right-5 z-[10000] flex items-center gap-2.5 px-4 py-3 bg-slate-900 text-white rounded-lg shadow-xl text-xs font-medium animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 stroke-[2]" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>,
        document.body
      )}

      {/* MODAL 1: Thêm học sinh mới */}
      {showAddModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Thêm học sinh mới</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Họ và tên học sinh *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn An"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email học sinh *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="an.nv@student.erm6.edu.vn"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Mật khẩu khởi tạo</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mặc định: 123456"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Ngày sinh</label>
                <input
                  type="date"
                  value={newDob}
                  onChange={(e) => setNewDob(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Giới tính</label>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as 'true' | 'false' | '')}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-slate-400 shadow-sm"
                >
                  <option value="true">Nam</option>
                  <option value="false">Nữ</option>
                  <option value="">Chưa xác định</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại học sinh</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0908 123 456"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại phụ huynh</label>
                <input
                  type="text"
                  value={newParentPhone}
                  onChange={(e) => setNewParentPhone(e.target.value)}
                  placeholder="0978 597 879"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Xếp vào lớp học</label>
                <select
                  value={newClassId}
                  onChange={(e) => setNewClassId(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-slate-400 shadow-sm"
                >
                  <option value="">Chưa xếp lớp</option>
                  <option value="1">Lớp 6A1</option>
                  <option value="2">Lớp 6A2</option>
                  <option value="3">Lớp 6A3</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleCreateStudent}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang lưu...' : 'Lưu học sinh'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Nhập danh sách từ Excel */}
      <ImportExcelModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={(msg) => {
          if (msg) showToast(msg);
          fetchStudents();
        }}
      />

      {/* MODAL 3: Xem chi tiết Học sinh */}
      {selectedStudent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Chi tiết hồ sơ Học sinh</h3>
              <button onClick={() => setSelectedStudent(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                <div className="w-11 h-11 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center overflow-hidden border border-slate-200 flex-shrink-0">
                  {selectedStudent.avatarUrl ? (
                    <img
                      src={selectedStudent.avatarUrl}
                      alt={selectedStudent.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(selectedStudent.name, 'HS')
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 text-sm">{selectedStudent.name}</span>
                    <span className="font-mono text-[11px] text-slate-400">{selectedStudent.code}</span>
                  </div>
                  <div className="text-slate-500 font-mono text-[11px]">{selectedStudent.email || 'Chưa có email'}</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Lớp đang học:</span>
                  <span className="font-semibold text-slate-900">{selectedStudent.className}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Ngày sinh:</span>
                  <span className="font-mono text-slate-800">
                    {selectedStudent.dob ? formatDateVN(selectedStudent.dob) : 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Giới tính:</span>
                  <span className="text-slate-800 font-medium">
                    {selectedStudent.gender === 'true' ? 'Nam' : selectedStudent.gender === 'false' ? 'Nữ' : 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">SĐT học sinh:</span>
                  <span className="font-mono text-slate-800">{selectedStudent.phoneNumber || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">SĐT phụ huynh:</span>
                  <span className="font-mono text-slate-800 font-semibold">{selectedStudent.parentPhone || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Trạng thái:</span>
                  <span className={`font-semibold ${selectedStudent.status === 'ACTIVE' ? 'text-emerald-600' : 'text-red-500'}`}>
                    {selectedStudent.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tài khoản bị khóa'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Ngày tham gia:</span>
                  <span className="font-mono text-slate-600">{selectedStudent.createdAt}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedStudent(null)}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors font-medium shadow-sm"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 4: Chỉnh sửa ĐẦY ĐỦ thông tin học sinh */}
      {editingStudent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Chỉnh sửa thông tin học sinh ({editingStudent.code})</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Cập nhật đầy đủ hồ sơ cá nhân, lớp học và mật khẩu tài khoản.</p>
              </div>
              <button onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Họ và tên học sinh *</label>
                <input
                  type="text"
                  value={editingStudent.name}
                  onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email học sinh</label>
                <input
                  type="email"
                  value={editingStudent.email}
                  onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                  placeholder="Chưa có email"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Lớp học</label>
                <select
                  value={editingStudent.classId ?? ''}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setEditingStudent({
                      ...editingStudent,
                      classId: val,
                      className: val ? `Lớp 6A${val}` : 'Chưa xếp lớp',
                    });
                  }}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-slate-400 shadow-sm"
                >
                  <option value="">Chưa xếp lớp</option>
                  <option value="1">Lớp 6A1</option>
                  <option value="2">Lớp 6A2</option>
                  <option value="3">Lớp 6A3</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Ngày sinh</label>
                <input
                  type="date"
                  value={editingStudent.dob}
                  onChange={(e) => setEditingStudent({ ...editingStudent, dob: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Giới tính</label>
                <select
                  value={editingStudent.gender}
                  onChange={(e) => setEditingStudent({ ...editingStudent, gender: e.target.value as 'true' | 'false' | '' })}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-slate-400 shadow-sm"
                >
                  <option value="true">Nam</option>
                  <option value="false">Nữ</option>
                  <option value="">Chưa xác định</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại học sinh</label>
                <input
                  type="text"
                  value={editingStudent.phoneNumber}
                  onChange={(e) => setEditingStudent({ ...editingStudent, phoneNumber: e.target.value })}
                  placeholder="0901 234 567"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại phụ huynh</label>
                <input
                  type="text"
                  value={editingStudent.parentPhone}
                  onChange={(e) => setEditingStudent({ ...editingStudent, parentPhone: e.target.value })}
                  placeholder="0978 597 879"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Đặt lại mật khẩu mới (Bỏ trống nếu giữ nguyên)</label>
                <input
                  type="password"
                  value={editingStudent.newPassword || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, newPassword: e.target.value })}
                  placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setEditingStudent(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateStudent}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang cập nhật...' : 'Cập nhật'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 5: Xác nhận Khóa / Mở khóa */}
      {lockingStudent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Xác nhận {lockingStudent.status === 'ACTIVE' ? 'khóa' : 'mở khóa'} tài khoản
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Thay đổi trạng thái truy cập của học sinh.</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
              Bạn có chắc chắn muốn {lockingStudent.status === 'ACTIVE' ? 'khóa' : 'mở khóa'} tài khoản học sinh <strong className="text-slate-900">{lockingStudent.name}</strong> ({lockingStudent.code})?
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setLockingStudent(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmToggleLock}
                disabled={isSubmitting}
                className={`px-3.5 py-1.5 text-xs text-white rounded-md transition-colors font-medium shadow-sm ${lockingStudent.status === 'ACTIVE' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
              >
                {lockingStudent.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 6: Xác nhận Xóa */}
      {deletingStudent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Xác nhận xóa học sinh</h3>
                <p className="text-xs text-slate-500 mt-0.5">Hành động này không thể hoàn tác.</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
              Bạn có chắc chắn muốn xóa học sinh <strong className="text-slate-900">{deletingStudent.name}</strong> ({deletingStudent.code})?
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeletingStudent(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang xóa...' : 'Xóa học sinh'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};