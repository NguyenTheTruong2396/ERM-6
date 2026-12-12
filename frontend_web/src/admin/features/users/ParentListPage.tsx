import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, Search, Eye, Edit3, Trash2, Phone, Link2, X, AlertTriangle, CheckCircle2, Loader2
} from 'lucide-react';
import { userService, BackendUser, formatDateVN } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

interface ParentRow {
  rawId: number;
  id: string;
  code: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  phone: string;
  dob: string;
  gender: 'true' | 'false' | '';
  newPassword?: string;
  studentName: string;
  isLinked: boolean;
  createdAt: string;
}

const getInitials = (name: string, fallback = 'PH') => {
  const words = name.trim().split(' ').filter(Boolean);
  if (words.length >= 2) {
    return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
  }
  return name ? name.slice(0, 2).toUpperCase() : fallback;
};

const mapBackendParent = (u: BackendUser): ParentRow => ({
  rawId: u.id,
  id: String(u.id),
  code: `PH${String(u.id).padStart(3, '0')}`,
  name: u.fullName || 'Chưa cập nhật',
  email: u.email || '',
  avatarUrl: u.avatarUrl || null,
  phone: u.phoneNumber || 'Chưa cập nhật',
  dob: u.dob ? String(u.dob).split('T')[0] : '',
  gender: u.gender === true ? 'true' : u.gender === false ? 'false' : '',
  newPassword: '',
  studentName: 'Chưa liên kết',
  isLinked: false,
  createdAt: u.createdAt ? formatDateVN(u.createdAt) : formatDateVN(new Date().toISOString()),
});

export const ParentListPage: React.FC = () => {
  const [parents, setParents] = useState<ParentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [linkFilter, setLinkFilter] = useState<'ALL' | 'LINKED' | 'UNLINKED'>('ALL');

  const [selectedParent, setSelectedParent] = useState<ParentRow | null>(null);
  const [editingParent, setEditingParent] = useState<ParentRow | null>(null);
  const [deletingParent, setDeletingParent] = useState<ParentRow | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDob, setNewDob] = useState('');
  const [newGender, setNewGender] = useState<'true' | 'false' | ''>('true');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const fetchParents = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    const [parentRes, studentRes] = await Promise.all([
      userService.getUsersByRole(4),
      userService.getUsersByRole(3),
    ]);
    if (!silent) setIsLoading(false);

    if (parentRes.success && parentRes.data) {
      const studentList = studentRes.success && studentRes.data ? studentRes.data : [];
      const mapped = parentRes.data.map((p) => {
        const base = mapBackendParent(p);
        const matchedChildren = studentList.filter(
          (s) => s.parentPhone && p.phoneNumber && s.parentPhone.trim() === p.phoneNumber.trim()
        );
        if (matchedChildren.length > 0) {
          return {
            ...base,
            isLinked: true,
            studentName: matchedChildren.map((c) => c.fullName).join(', '),
          };
        }
        return base;
      });
      setParents(mapped);
    } else if (!silent) {
      showToast(parentRes.message || 'Không thể tải danh sách phụ huynh!');
    }
  }, []);

  useEffect(() => {
    fetchParents(false);
  }, [fetchParents]);

  useRealtimeRefresh(['users', 'family', 'profile'], () => fetchParents(true));

  const handleConfirmDelete = async () => {
    if (!deletingParent) return;
    setIsSubmitting(true);
    const res = await userService.deleteUser(deletingParent.rawId);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã xóa phụ huynh "${deletingParent.name}" thành công!`);
      setDeletingParent(null);
      fetchParents();
    } else {
      showToast(res.message || 'Xóa phụ huynh thất bại!');
    }
  };

  const handleCreateParent = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      showToast('Vui lòng nhập đầy đủ họ tên và số điện thoại phụ huynh!');
      return;
    }
    if (newPassword.trim() && newPassword.trim().length < 6) {
      showToast('Mật khẩu khởi tạo phải có ít nhất 6 ký tự!');
      return;
    }

    setIsSubmitting(true);
    const res = await userService.createUser({
      fullName: newName.trim(),
      phoneNumber: newPhone.trim(),
      email: newEmail.trim() || null,
      password: newPassword.trim() || '123456',
      dob: newDob || null,
      gender: newGender === '' ? null : newGender === 'true',
      roleId: 4,
    });
    setIsSubmitting(false);

    if (res.success) {
      setShowAddModal(false);
      showToast(`Đã thêm phụ huynh "${newName.trim()}" thành công!`);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewPassword('');
      setNewDob('');
      setNewGender('true');
      fetchParents();
    } else {
      showToast(res.message || 'Thêm phụ huynh thất bại!');
    }
  };

  const handleUpdateParent = async () => {
    if (!editingParent) return;
    if (!editingParent.name.trim()) {
      showToast('Họ và tên phụ huynh không được để trống!');
      return;
    }

    const payload: any = {
      fullName: editingParent.name.trim(),
      phoneNumber: editingParent.phone === 'Chưa cập nhật' ? null : editingParent.phone.trim() || null,
      email: editingParent.email.trim() || null,
      dob: editingParent.dob || null,
      gender: editingParent.gender === '' ? null : editingParent.gender === 'true',
    };

    if (editingParent.newPassword && editingParent.newPassword.trim().length > 0) {
      if (editingParent.newPassword.trim().length < 6) {
        showToast('Mật khẩu mới phải có ít nhất 6 ký tự!');
        return;
      }
      payload.password = editingParent.newPassword.trim();
    }

    setIsSubmitting(true);
    const res = await userService.updateUser(editingParent.rawId, payload);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã cập nhật thông tin phụ huynh "${editingParent.name}" thành công!`);
      setEditingParent(null);
      fetchParents();
    } else {
      showToast(res.message || 'Cập nhật thất bại!');
    }
  };

  const filteredParents = parents.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.studentName.toLowerCase().includes(search.toLowerCase());

    const matchesLink =
      linkFilter === 'ALL'
        ? true
        : linkFilter === 'LINKED'
          ? p.isLinked
          : !p.isLinked;

    return matchesSearch && matchesLink;
  });

  const linkedCount = parents.filter((p) => p.isLinked).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Phụ huynh</h1>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          <span>Thêm phụ huynh</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Tổng phụ huynh</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{parents.length}</div>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Đã ghép nối con</div>
          <div className="text-xl sm:text-2xl font-semibold text-slate-900 mt-1 tracking-tight">{linkedCount}</div>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="text-xs font-medium text-slate-500">Chưa liên kết con</div>
          <div className="text-xl sm:text-2xl font-semibold text-amber-600 mt-1 tracking-tight">{parents.length - linkedCount}</div>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white border border-slate-200/80 rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 stroke-[1.5]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm phụ huynh, SĐT, mã ID..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
            />
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={linkFilter}
              onChange={(e) => setLinkFilter(e.target.value as 'ALL' | 'LINKED' | 'UNLINKED')}
              className="w-full sm:w-auto text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-3 py-1.5 focus:outline-none focus:border-slate-400 shadow-sm cursor-pointer"
            >
              <option value="ALL">Liên kết: Tất cả phụ huynh</option>
              <option value="LINKED">Liên kết: Đã ghép nối con</option>
              <option value="UNLINKED">Liên kết: Chưa liên kết con</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-4 w-20">Mã ID</th>
                <th className="py-3 px-4 min-w-[200px]">Phụ huynh</th>
                <th className="py-3 px-4 min-w-[140px]">Số điện thoại (SMS OTP)</th>
                <th className="py-3 px-4 min-w-[170px]">Học sinh liên kết</th>
                <th className="py-3 px-4 w-32">Ngày tham gia</th>
                <th className="py-3 px-4 text-right pr-6 w-28">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách phụ huynh...
                    </span>
                  </td>
                </tr>
              ) : filteredParents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Không tìm thấy phụ huynh nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredParents.map((parent) => {
                  const initials = getInitials(parent.name, 'PH');

                  return (
                    <tr key={parent.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 font-medium whitespace-nowrap">
                        {parent.code}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center justify-center border border-slate-200 flex-shrink-0 overflow-hidden">
                            {parent.avatarUrl ? (
                              <img
                                src={parent.avatarUrl}
                                alt={parent.name}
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
                            <div className="font-medium text-slate-900">{parent.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{parent.email || 'Chưa có email'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono font-medium">
                          <Phone className="w-3 h-3 text-slate-400 flex-shrink-0" /> {parent.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {parent.isLinked ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200/70 whitespace-nowrap">
                            <Link2 className="w-3 h-3 stroke-[1.75] flex-shrink-0" />
                            <span>{parent.studentName}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-medium border border-slate-200 whitespace-nowrap">
                            Chưa liên kết
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 font-mono whitespace-nowrap">{parent.createdAt}</td>
                      <td className="py-3.5 px-4 text-right pr-6 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => setSelectedParent(parent)}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300 transition-all shadow-sm"
                            title="Xem chi tiết"
                          >
                            <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                          <button
                            onClick={() => setEditingParent({ ...parent, newPassword: '' })}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
                            title="Chỉnh sửa thông tin & mật khẩu"
                          >
                            <Edit3 className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                          <button
                            onClick={() => setDeletingParent(parent)}
                            className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all shadow-sm"
                            title="Xóa phụ huynh"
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

      {/* MODAL 1: Thêm Phụ huynh mới */}
      {showAddModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Thêm Phụ huynh mới</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Họ và tên Phụ huynh *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Tuấn"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại (SMS OTP) *</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0909 123 456"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email liên hệ</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="tuan.nm@gmail.com"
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
                <label className="block text-slate-700 font-medium mb-1">Mật khẩu khởi tạo</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mặc định: 123456"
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
                onClick={handleCreateParent}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang lưu...' : 'Lưu phụ huynh'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Xem chi tiết Phụ huynh */}
      {selectedParent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Chi tiết hồ sơ Phụ huynh</h3>
              <button onClick={() => setSelectedParent(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                <div className="w-11 h-11 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center overflow-hidden border border-slate-200 flex-shrink-0">
                  {selectedParent.avatarUrl ? (
                    <img
                      src={selectedParent.avatarUrl}
                      alt={selectedParent.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(selectedParent.name, 'PH')
                  )}
                </div>
                <div>
                  <div className="font-semibold text-slate-900 text-sm">{selectedParent.name}</div>
                  <div className="text-slate-500 font-mono text-[11px] mt-0.5">{selectedParent.phone}</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Mã phụ huynh:</span>
                  <span className="font-mono font-medium text-slate-900">{selectedParent.code}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Email liên hệ:</span>
                  <span className="font-mono text-slate-800">{selectedParent.email || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Ngày sinh:</span>
                  <span className="font-mono text-slate-800">
                    {selectedParent.dob ? formatDateVN(selectedParent.dob) : 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Giới tính:</span>
                  <span className="text-slate-800 font-medium">
                    {selectedParent.gender === 'true' ? 'Nam' : selectedParent.gender === 'false' ? 'Nữ' : 'Chưa cập nhật'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Học sinh liên kết:</span>
                  <span className={`font-semibold ${selectedParent.isLinked ? 'text-emerald-700' : 'text-slate-400'}`}>
                    {selectedParent.studentName}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Ngày tham gia:</span>
                  <span className="font-mono text-slate-600">{selectedParent.createdAt}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedParent(null)}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors font-medium shadow-sm"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: Chỉnh sửa thông tin & mật khẩu Phụ huynh */}
      {editingParent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Chỉnh sửa thông tin Phụ huynh ({editingParent.code})</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Cập nhật hồ sơ liên hệ và mật khẩu tài khoản phụ huynh.</p>
              </div>
              <button onClick={() => setEditingParent(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-medium mb-1">Họ và tên Phụ huynh *</label>
                <input
                  type="text"
                  value={editingParent.name}
                  onChange={(e) => setEditingParent({ ...editingParent, name: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại (SMS OTP)</label>
                <input
                  type="text"
                  value={editingParent.phone === 'Chưa cập nhật' ? '' : editingParent.phone}
                  onChange={(e) => setEditingParent({ ...editingParent, phone: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email liên hệ</label>
                <input
                  type="email"
                  value={editingParent.email}
                  onChange={(e) => setEditingParent({ ...editingParent, email: e.target.value })}
                  placeholder="Chưa có email"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Ngày sinh</label>
                <input
                  type="date"
                  value={editingParent.dob}
                  onChange={(e) => setEditingParent({ ...editingParent, dob: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Giới tính</label>
                <select
                  value={editingParent.gender}
                  onChange={(e) => setEditingParent({ ...editingParent, gender: e.target.value as 'true' | 'false' | '' })}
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
                  value={editingParent.newPassword || ''}
                  onChange={(e) => setEditingParent({ ...editingParent, newPassword: e.target.value })}
                  placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 transition-all"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setEditingParent(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateParent}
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

      {/* MODAL 4: Xác nhận Xóa Phụ huynh */}
      {deletingParent && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Xác nhận xóa phụ huynh</h3>
                <p className="text-xs text-slate-500 mt-0.5">Hành động này không thể hoàn tác.</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
              Bạn có chắc chắn muốn xóa tài khoản phụ huynh <strong className="text-slate-900">{deletingParent.name}</strong> ({deletingParent.code})?
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeletingParent(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang xóa...' : 'Xóa phụ huynh'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};