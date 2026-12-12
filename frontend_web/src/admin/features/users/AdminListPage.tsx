import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck, Plus, Eye, Edit3, Lock, Unlock, Trash2, KeyRound, X, AlertTriangle, CheckCircle2, Loader2
} from 'lucide-react';
import { userService, BackendUser, formatDateVN } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

interface AdminRow {
  rawId: number;
  id: string;
  code: string;
  name: string;
  email: string;
  phoneNumber: string;
  roleLevel: string;
  status: 'ACTIVE' | 'LOCKED';
  createdAt: string;
}

const mapBackendAdmin = (u: BackendUser): AdminRow => ({
  rawId: u.id,
  id: String(u.id),
  code: `ADM${String(u.id).padStart(3, '0')}`,
  name: u.fullName || 'Quản trị viên',
  email: u.email || 'Chưa có email',
  phoneNumber: u.phoneNumber || '',
  roleLevel: 'System Administrator',
  status: u.isActive === false ? 'LOCKED' : 'ACTIVE',
  createdAt: u.createdAt ? formatDateVN(u.createdAt) : formatDateVN(new Date().toISOString()),
});

export const AdminListPage: React.FC = () => {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedAdmin, setSelectedAdmin] = useState<AdminRow | null>(null);
  const [editingAdmin, setEditingAdmin] = useState<AdminRow | null>(null);
  const [resetPassAdmin, setResetPassAdmin] = useState<AdminRow | null>(null);
  const [lockingAdmin, setLockingAdmin] = useState<AdminRow | null>(null);
  const [deletingAdmin, setDeletingAdmin] = useState<AdminRow | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // State Form Thêm mới
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');

  // State Form Đặt lại mật khẩu
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => setToastMessage(msg);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const fetchAdmins = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    const res = await userService.getUsersByRole(1);
    if (!silent) setIsLoading(false);
    if (res.success && res.data) {
      setAdmins(res.data.map(mapBackendAdmin));
    } else if (!silent) {
      showToast(res.message || 'Không thể tải danh sách quản trị viên!');
    }
  }, []);

  useEffect(() => {
    fetchAdmins(false);
  }, [fetchAdmins]);

  useRealtimeRefresh(['users', 'profile'], () => fetchAdmins(true));

  const handleCreateAdmin = async () => {
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) {
      showToast('Vui lòng nhập đầy đủ họ tên, email và mật khẩu khởi tạo!');
      return;
    }
    if (newPassword.trim().length < 6) {
      showToast('Mật khẩu khởi tạo phải có ít nhất 6 ký tự!');
      return;
    }

    setIsSubmitting(true);
    const res = await userService.createUser({
      fullName: newName.trim(),
      email: newEmail.trim(),
      password: newPassword.trim(),
      phoneNumber: newPhone.trim() || null,
      roleId: 1,
    });
    setIsSubmitting(false);

    if (res.success) {
      setShowAddModal(false);
      showToast(`Đã thêm quản trị viên "${newName.trim()}" thành công!`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      fetchAdmins();
    } else {
      showToast(res.message || 'Thêm quản trị viên thất bại!');
    }
  };

  const handleUpdateAdmin = async () => {
    if (!editingAdmin) return;
    if (!editingAdmin.name.trim()) {
      showToast('Họ và tên quản trị viên không được để trống!');
      return;
    }

    setIsSubmitting(true);
    const res = await userService.updateUser(editingAdmin.rawId, {
      fullName: editingAdmin.name.trim(),
      email: editingAdmin.email.trim(),
      phoneNumber: editingAdmin.phoneNumber.trim() || null,
    });
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã cập nhật thông tin "${editingAdmin.name}" thành công!`);
      setEditingAdmin(null);
      fetchAdmins();
    } else {
      showToast(res.message || 'Cập nhật thất bại!');
    }
  };

  const handleResetPassword = async () => {
    if (!resetPassAdmin) return;
    if (resetPasswordValue.trim().length < 6) {
      showToast('Mật khẩu mới phải có ít nhất 6 ký tự!');
      return;
    }

    setIsSubmitting(true);
    const res = await userService.updateUser(resetPassAdmin.rawId, {
      password: resetPasswordValue.trim(),
    });
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã đặt lại mật khẩu cho "${resetPassAdmin.name}" thành công!`);
      setResetPassAdmin(null);
      setResetPasswordValue('');
    } else {
      showToast(res.message || 'Đặt lại mật khẩu thất bại!');
    }
  };

  const handleConfirmToggleLock = async () => {
    if (!lockingAdmin) return;
    const nextActive = lockingAdmin.status === 'LOCKED';
    setIsSubmitting(true);
    const res = await userService.updateUser(lockingAdmin.rawId, { isActive: nextActive });
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã ${nextActive ? 'mở khóa' : 'khóa'} tài khoản "${lockingAdmin.name}" thành công!`);
      setLockingAdmin(null);
      fetchAdmins();
    } else {
      showToast(res.message || 'Thao tác thất bại!');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAdmin) return;
    setIsSubmitting(true);
    const res = await userService.deleteUser(deletingAdmin.rawId);
    setIsSubmitting(false);

    if (res.success) {
      showToast(`Đã xóa quản trị viên "${deletingAdmin.name}" thành công!`);
      setDeletingAdmin(null);
      fetchAdmins();
    } else {
      showToast(res.message || 'Xóa thất bại!');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Quản trị viên</h1>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          <span>Thêm quản trị viên</span>
        </button>
      </div>

      {/* Bảng dữ liệu */}
      <div className="bg-white border border-slate-200/80 rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-2 text-xs font-semibold text-slate-800">
          <ShieldCheck className="w-4 h-4 text-slate-500 stroke-[1.5]" />
          <span>Danh sách tài khoản quản trị hệ thống ({admins.length})</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-4 w-24">Mã ID</th>
                <th className="py-3 px-4 min-w-[180px]">Tài khoản (Họ tên)</th>
                <th className="py-3 px-4 min-w-[200px]">Email</th>
                <th className="py-3 px-4 min-w-[170px]">Cấp độ quyền</th>
                <th className="py-3 px-4 w-32">Trạng thái</th>
                <th className="py-3 px-4 text-right pr-6 w-40">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách quản trị viên...
                    </span>
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Chưa có tài khoản quản trị viên nào.
                  </td>
                </tr>
              ) : (
                admins.map((admin) => (
                  <tr key={admin.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 font-medium whitespace-nowrap">
                      {admin.code}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      <span className={admin.status === 'LOCKED' ? 'text-slate-400 line-through' : ''}>
                        {admin.name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                      {admin.email}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                        {admin.roleLevel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {admin.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0"></span>
                          Hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 flex-shrink-0"></span>
                          Đã khóa
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right pr-6 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => setSelectedAdmin(admin)}
                          className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-slate-100 hover:text-slate-900 transition-all shadow-sm"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
                        </button>
                        <button
                          onClick={() => setEditingAdmin(admin)}
                          className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
                          title="Chỉnh sửa thông tin"
                        >
                          <Edit3 className="w-3.5 h-3.5 stroke-[1.5]" />
                        </button>
                        <button
                          onClick={() => { setResetPassAdmin(admin); setResetPasswordValue(''); }}
                          className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-amber-50 hover:text-amber-600 hover:border-amber-200 transition-all shadow-sm"
                          title="Đặt lại mật khẩu"
                        >
                          <KeyRound className="w-3.5 h-3.5 stroke-[1.5]" />
                        </button>
                        <button
                          onClick={() => setLockingAdmin(admin)}
                          className={`w-7 h-7 inline-flex items-center justify-center border rounded transition-all shadow-sm ${admin.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200/80 hover:bg-emerald-100'
                            : 'bg-red-50 text-red-600 border-red-200/80 hover:bg-red-100'
                            }`}
                          title={admin.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                        >
                          {admin.status === 'ACTIVE' ? (
                            <Unlock className="w-3.5 h-3.5 stroke-[1.75]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                          )}
                        </button>
                        <button
                          onClick={() => setDeletingAdmin(admin)}
                          className="w-7 h-7 inline-flex items-center justify-center text-slate-500 bg-white border border-slate-200 rounded hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all shadow-sm"
                          title="Xóa quản trị viên"
                        >
                          <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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

      {/* MODAL 1: Thêm Quản trị viên mới (Đã bỏ chọn cấp độ) */}
      {showAddModal && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Thêm Quản trị viên mới</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Họ và tên Quản trị viên *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Địa chỉ Email (Tài khoản đăng nhập) *</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="admin@erm6.edu.vn"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0901 234 567"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Mật khẩu khởi tạo *</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleCreateAdmin}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang tạo...' : 'Tạo quản trị viên'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Xem chi tiết */}
      {selectedAdmin && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Chi tiết Quản trị viên</h3>
              <button onClick={() => setSelectedAdmin(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                <div className="font-semibold text-slate-900 text-sm">{selectedAdmin.name}</div>
                <div className="text-slate-500 font-mono text-[11px] mt-0.5">{selectedAdmin.email}</div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Mã quản trị:</span>
                  <span className="font-mono font-medium text-slate-900">{selectedAdmin.code}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Cấp độ quyền:</span>
                  <span className="font-semibold text-indigo-700">{selectedAdmin.roleLevel}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Số điện thoại:</span>
                  <span className="font-mono text-slate-800">{selectedAdmin.phoneNumber || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Trạng thái:</span>
                  <span className={`font-semibold ${selectedAdmin.status === 'ACTIVE' ? 'text-emerald-600' : 'text-red-500'}`}>
                    {selectedAdmin.status === 'ACTIVE' ? 'Đang hoạt động' : 'Tài khoản bị khóa'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Ngày tạo:</span>
                  <span className="font-mono text-slate-600">{selectedAdmin.createdAt}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedAdmin(null)}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors font-medium shadow-sm"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: Chỉnh sửa thông tin (Đã bỏ chọn cấp độ) */}
      {editingAdmin && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Chỉnh sửa Quản trị viên ({editingAdmin.code})</h3>
              <button onClick={() => setEditingAdmin(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Họ và tên Quản trị viên *</label>
                <input
                  type="text"
                  value={editingAdmin.name}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, name: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Địa chỉ Email</label>
                <input
                  type="email"
                  value={editingAdmin.email}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, email: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={editingAdmin.phoneNumber}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, phoneNumber: e.target.value })}
                  placeholder="0901 234 567"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setEditingAdmin(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateAdmin}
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

      {/* MODAL 4: Đặt lại mật khẩu */}
      {resetPassAdmin && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Đặt lại mật khẩu</h3>
              <button onClick={() => setResetPassAdmin(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600">
                Nhập mật khẩu mới cho tài khoản <strong className="text-slate-900">{resetPassAdmin.name}</strong> ({resetPassAdmin.email}):
              </p>
              <input
                type="password"
                value={resetPasswordValue}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                placeholder="Tối thiểu 6 ký tự..."
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setResetPassAdmin(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleResetPassword}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang lưu...' : 'Lưu mật khẩu'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 5: Xác nhận Khóa / Mở khóa */}
      {lockingAdmin && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Xác nhận {lockingAdmin.status === 'ACTIVE' ? 'khóa' : 'mở khóa'} tài khoản
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Thay đổi quyền truy cập Cổng Quản trị.</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
              Bạn có chắc chắn muốn {lockingAdmin.status === 'ACTIVE' ? 'khóa' : 'mở khóa'} tài khoản quản trị viên <strong className="text-slate-900">{lockingAdmin.name}</strong>?
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setLockingAdmin(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmToggleLock}
                disabled={isSubmitting}
                className={`px-3.5 py-1.5 text-xs text-white rounded-md transition-colors font-medium shadow-sm ${lockingAdmin.status === 'ACTIVE' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
              >
                {lockingAdmin.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 6: Xác nhận Xóa */}
      {deletingAdmin && createPortal(
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Xác nhận xóa quản trị viên</h3>
                <p className="text-xs text-slate-500 mt-0.5">Hành động này không thể hoàn tác.</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
              Bạn có chắc chắn muốn xóa tài khoản quản trị viên <strong className="text-slate-900">{deletingAdmin.name}</strong> ({deletingAdmin.code})?
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeletingAdmin(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md transition-colors font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium shadow-sm"
              >
                {isSubmitting ? 'Đang xóa...' : 'Xóa quản trị viên'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};