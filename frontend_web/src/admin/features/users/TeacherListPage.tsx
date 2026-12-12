import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, Search, Eye, Edit3, Trash2, Phone, X, AlertTriangle, CheckCircle2, Loader2
} from 'lucide-react';
import { userService, BackendUser, formatDateVN } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

interface TeacherRow {
  rawId: number;
  id: string;
  code: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  subject: string;
  assignedClasses: string[];
  phone: string;
  dob: string;
  gender: 'true' | 'false' | '';
  newPassword?: string;
  createdAt: string;
}

const getInitials = (name: string, fallback = 'GV') => {
  const words = name.trim().split(' ').filter(Boolean);
  if (words.length >= 2) {
    return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
  }
  return name ? name.slice(0, 2).toUpperCase() : fallback;
};

const mapBackendTeacher = (u: BackendUser): TeacherRow => ({
  rawId: u.id,
  id: String(u.id),
  code: `GV${String(u.id).padStart(3, '0')}`,
  name: u.fullName || 'Chưa cập nhật',
  email: u.email || 'Chưa có email',
  avatarUrl: u.avatarUrl || null,
  subject: 'Tiếng Anh lớp 6 (Global Success)',
  assignedClasses: u.classroom?.name ? [u.classroom.name] : u.classroomId ? [`6A${u.classroomId}`] : [],
  phone: u.phoneNumber || 'Chưa cập nhật',
  dob: u.dob ? String(u.dob).split('T')[0] : '',
  gender: u.gender === true ? 'true' : u.gender === false ? 'false' : '',
  newPassword: '',
  createdAt: u.createdAt ? formatDateVN(u.createdAt) : formatDateVN(new Date().toISOString()),
});

export const TeacherListPage: React.FC = () => {
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>('ALL');

  const [selectedTeacher, setSelectedTeacher] = useState<TeacherRow | null>(null);
  const [editingTeacher, setEditingTeacher] = useState<TeacherRow | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState<TeacherRow | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDob, setNewDob] = useState('');
  const [newGender, setNewGender] = useState<'true' | 'false' | ''>('true');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const fetchTeachers = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    const res = await userService.getUsersByRole(2);
    if (!silent) setIsLoading(false);
    if (res.success && res.data) {
      setTeachers(res.data.map(mapBackendTeacher));
    } else if (!silent) {
      showToast(res.message || 'Không thể tải danh sách giáo viên!');
    }
  }, []);

  useEffect(() => {
    fetchTeachers(false);
  }, [fetchTeachers]);

  useRealtimeRefresh(['users', 'classes', 'profile'], () => fetchTeachers(true));

  const handleConfirmDelete = async () => {
    if (!deletingTeacher) return;
    setIsSubmitting(true);
    const res = await userService.deleteUser(deletingTeacher.rawId);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã xóa giáo viên "${deletingTeacher.name}" thành công!`);
      setDeletingTeacher(null);
      fetchTeachers();
    } else {
      showToast(res.message || 'Xóa giáo viên thất bại!');
    }
  };

  const handleCreateTeacher = async () => {
    if (!newName.trim() || !newEmail.trim()) {
      showToast('Vui lòng nhập đầy đủ họ tên và email giáo viên!');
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
      dob: newDob || null,
      gender: newGender === '' ? null : newGender === 'true',
      roleId: 2,
    });
    setIsSubmitting(false);

    if (res.success) {
      setShowAddModal(false);
      showToast(`Đã thêm giáo viên "${newName.trim()}" thành công!`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewDob('');
      setNewGender('true');
      fetchTeachers();
    } else {
      showToast(res.message || 'Thêm giáo viên thất bại!');
    }
  };

  const handleUpdateTeacher = async () => {
    if (!editingTeacher) return;
    if (!editingTeacher.name.trim()) {
      showToast('Họ và tên giáo viên không được để trống!');
      return;
    }

    const payload: any = {
      fullName: editingTeacher.name.trim(),
      email: editingTeacher.email.trim(),
      phoneNumber: editingTeacher.phone === 'Chưa cập nhật' ? null : editingTeacher.phone.trim() || null,
      dob: editingTeacher.dob || null,
      gender: editingTeacher.gender === '' ? null : editingTeacher.gender === 'true',
    };

    if (editingTeacher.newPassword && editingTeacher.newPassword.trim().length > 0) {
      if (editingTeacher.newPassword.trim().length < 6) {
        showToast('Mật khẩu mới phải có ít nhất 6 ký tự!');
        return;
      }
      payload.password = editingTeacher.newPassword.trim();
    }

    setIsSubmitting(true);
    const res = await userService.updateUser(editingTeacher.rawId, payload);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã cập nhật thông tin giáo viên "${editingTeacher.name}" thành công!`);
      setEditingTeacher(null);
      fetchTeachers();
    } else {
      showToast(res.message || 'Cập nhật thất bại!');
    }
  };

  const filteredTeachers = teachers.filter((t) => {
    const matchesSearch =
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.email.toLowerCase().includes(search.toLowerCase()) ||
      t.code.toLowerCase().includes(search.toLowerCase());

    const matchesClass =
      classFilter === 'ALL'
        ? true
        : classFilter === 'ASSIGNED'
          ? t.assignedClasses.length > 0
          : t.assignedClasses.length === 0;

    return matchesSearch && matchesClass;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Giáo viên</h1>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          <span>Thêm giáo viên</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Tổng số giáo viên</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{teachers.length}</div>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Đã phân công lớp</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">
            {teachers.filter((t) => t.assignedClasses.length > 0).length}
          </div>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Chưa phân công lớp</div>
          <div className="text-xl sm:text-2xl font-semibold text-amber-600 mt-1 tracking-tight">
            {teachers.filter((t) => t.assignedClasses.length === 0).length}
          </div>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white border border-slate-200/80 rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 stroke-[1.5]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm giáo viên theo tên, email, mã ID..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
            />
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as 'ALL' | 'ASSIGNED' | 'UNASSIGNED')}
              className="w-full sm:w-auto text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-3 py-1.5 focus:outline-none focus:border-slate-400 shadow-sm cursor-pointer"
            >
              <option value="ALL">Phân công: Tất cả giáo viên</option>
              <option value="ASSIGNED">Phân công: Đã xếp lớp giảng dạy</option>
              <option value="UNASSIGNED">Phân công: Chưa xếp lớp giảng dạy</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[750px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-4 w-20">Mã ID</th>
                <th className="py-3 px-4 min-w-[200px]">Giáo viên</th>
                <th className="py-3 px-4 min-w-[170px]">Chuyên đề phụ trách</th>
                <th className="py-3 px-4 min-w-[160px]">Lớp đang giảng dạy</th>
                <th className="py-3 px-4 min-w-[130px]">Liên hệ</th>
                <th className="py-3 px-4 text-right pr-6 w-28">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách giáo viên...
                    </span>
                  </td>
                </tr>
              ) : filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Không tìm thấy giáo viên nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher) => {
                  const initials = getInitials(teacher.name, 'GV');

                  return (
                    <tr key={teacher.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 font-medium whitespace-nowrap">
                        {teacher.code}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center justify-center border border-slate-200 flex-shrink-0 overflow-hidden">
                            {teacher.avatarUrl ? (
                              <img
                                src={teacher.avatarUrl}
                                alt={teacher.name}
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
                            <div className="font-medium text-slate-900">{teacher.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{teacher.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{teacher.subject}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {teacher.assignedClasses.length > 0 ? (
                          <div className="flex gap-1 flex-wrap">
                            {teacher.assignedClasses.map((c) => (
                              <span
                                key={c}
                                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 whitespace-nowrap"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                            Chưa xếp lớp
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono">
                          <Phone className="w-3 h-3 text-slate-400 flex-shrink-0" /> {teacher.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right pr-6 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => setSelectedTeacher(teacher)}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300 transition-all shadow-sm"
                            title="Xem chi tiết"
                          >
                            <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                          <button
                            onClick={() => setEditingTeacher({ ...teacher, newPassword: '' })}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
                            title="Chỉnh sửa thông tin & mật khẩu"
                          >
                            <Edit3 className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                          <button
                            onClick={() => setDeletingTeacher(teacher)}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all shadow-sm"
                            title="Xóa giáo viên"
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

      {/* MODAL 1: Thêm Giáo viên mới */}
      {showAddModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Thêm Giáo viên mới</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Họ và tên Giáo viên *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ví dụ: ThS. Nguyễn Văn A"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email trường *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="a.nv@hutech.edu.vn"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Mật khẩu khởi tạo</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mặc định: 123456"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Ngày sinh</label>
                <input
                  type="date"
                  value={newDob}
                  onChange={(e) => setNewDob(e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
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

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0903 123 456"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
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
                onClick={handleCreateTeacher}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang lưu...' : 'Lưu giáo viên'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Xem chi tiết Giáo viên */}
      {selectedTeacher && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Chi tiết Giáo viên</h3>
              <button onClick={() => setSelectedTeacher(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                <div className="w-11 h-11 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center overflow-hidden border border-slate-200 flex-shrink-0">
                  {selectedTeacher.avatarUrl ? (
                    <img
                      src={selectedTeacher.avatarUrl}
                      alt={selectedTeacher.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(selectedTeacher.name, 'GV')
                  )}
                </div>
                <div>
                  <div className="font-semibold text-slate-900 text-sm">{selectedTeacher.name}</div>
                  <div className="text-slate-500 font-mono text-[11px] mt-0.5">{selectedTeacher.email}</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Mã giáo viên:</span>
                  <span className="font-mono font-medium text-slate-900">{selectedTeacher.code}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Chuyên đề phụ trách:</span>
                  <span className="font-semibold text-slate-900">{selectedTeacher.subject}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Ngày sinh:</span>
                  <span className="font-mono text-slate-800">
                    {selectedTeacher.dob ? formatDateVN(selectedTeacher.dob) : 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Giới tính:</span>
                  <span className="text-slate-800 font-medium">
                    {selectedTeacher.gender === 'true' ? 'Nam' : selectedTeacher.gender === 'false' ? 'Nữ' : 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Số điện thoại:</span>
                  <span className="font-mono text-slate-800">{selectedTeacher.phone}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Ngày tham gia:</span>
                  <span className="font-mono text-slate-600">{selectedTeacher.createdAt}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedTeacher(null)}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors font-medium shadow-sm"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: Chỉnh sửa thông tin & mật khẩu Giáo viên */}
      {editingTeacher && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Chỉnh sửa thông tin Giáo viên ({editingTeacher.code})</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Cập nhật hồ sơ cá nhân và mật khẩu tài khoản giáo viên.</p>
              </div>
              <button onClick={() => setEditingTeacher(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Họ và tên Giáo viên *</label>
                <input
                  type="text"
                  value={editingTeacher.name}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, name: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email trường</label>
                <input
                  type="email"
                  value={editingTeacher.email}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, email: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={editingTeacher.phone === 'Chưa cập nhật' ? '' : editingTeacher.phone}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, phone: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Ngày sinh</label>
                <input
                  type="date"
                  value={editingTeacher.dob}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, dob: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Giới tính</label>
                <select
                  value={editingTeacher.gender}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, gender: e.target.value as 'true' | 'false' | '' })}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-slate-400 shadow-sm"
                >
                  <option value="true">Nam</option>
                  <option value="false">Nữ</option>
                  <option value="">Chưa xác định</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Đặt lại mật khẩu mới (Bỏ trống nếu giữ nguyên)</label>
                <input
                  type="password"
                  value={editingTeacher.newPassword || ''}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, newPassword: e.target.value })}
                  placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setEditingTeacher(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateTeacher}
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

      {/* MODAL 4: Xác nhận Xóa Giáo viên */}
      {deletingTeacher && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Xác nhận xóa giáo viên</h3>
                <p className="text-xs text-slate-500 mt-0.5">Hành động này không thể hoàn tác.</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
              Bạn có chắc chắn muốn xóa tài khoản giáo viên <strong className="text-slate-900">{deletingTeacher.name}</strong> ({deletingTeacher.code})?
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeletingTeacher(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang xóa...' : 'Xóa giáo viên'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};