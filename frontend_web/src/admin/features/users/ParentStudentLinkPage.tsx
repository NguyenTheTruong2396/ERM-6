import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  Link2,
  Unlink,
  CheckCircle2,
  XCircle,
  X,
  Trash2,
  UserCheck,
  RefreshCw,
  Lock,
  Unlock,
  Loader2,
} from 'lucide-react';
import { familyService, FamilyLinkItem } from '../../services/familyService';
import { userService, BackendUser, formatDateVN } from '../../services/userService';
import { useRealtimeRefresh } from '@shared/services/realtimeService';

export const ParentStudentLinkPage: React.FC = () => {
  const [links, setLinks] = useState<FamilyLinkItem[]>([]);
  const [parents, setParents] = useState<BackendUser[]>([]);
  const [students, setStudents] = useState<BackendUser[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAutoLinking, setIsAutoLinking] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals & States
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [deletingLink, setDeletingLink] = useState<FamilyLinkItem | null>(null);

  // Combobox Phụ huynh & Học sinh
  const [selectedParent, setSelectedParent] = useState<BackendUser | null>(null);
  const [parentSearchQuery, setParentSearchQuery] = useState<string>('');
  const [showParentDropdown, setShowParentDropdown] = useState<boolean>(false);

  const [selectedStudent, setSelectedStudent] = useState<BackendUser | null>(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
  const [showStudentDropdown, setShowStudentDropdown] = useState<boolean>(false);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // Tải đồng thời danh sách liên kết, phụ huynh (roleId=4) và học sinh (roleId=3)
  const fetchAllData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    const [linksRes, parentsRes, studentsRes] = await Promise.all([
      familyService.getAllLinks({ limit: 500 }),
      userService.getUsersByRole(4),
      userService.getUsersByRole(3),
    ]);

    if (linksRes.success && linksRes.data) {
      setLinks(linksRes.data.items);
    } else if (!silent) {
      showToast(linksRes.message || 'Không tải được danh sách liên kết!', 'error');
    }

    if (parentsRes.success && parentsRes.data) {
      setParents(parentsRes.data);
    }
    if (studentsRes.success && studentsRes.data) {
      setStudents(studentsRes.data);
    }
    if (!silent) setIsLoading(false);
  };

  useEffect(() => {
    fetchAllData(false);
  }, []);

  useRealtimeRefresh(['family', 'users', 'profile'], () => fetchAllData(true));

  // Tự động ghép cặp theo SĐT phụ huynh
  const handleAutoLink = async () => {
    if (isAutoLinking) return;
    setIsAutoLinking(true);
    const res = await familyService.autoLinkByPhone();
    setIsAutoLinking(false);

    if (res.success) {
      const count = res.data?.newlyLinkedCount ?? 0;
      showToast(
        count > 0
          ? `Đã tự động ghép cặp thành công ${count} liên kết mới!`
          : 'Không có cặp phụ huynh - học sinh trùng SĐT nào mới để ghép.'
      );
      fetchAllData();
    } else {
      showToast(res.message || 'Tự động ghép cặp thất bại!', 'error');
    }
  };

  // Mở Modal tạo ghép nối mới
  const handleOpenAddModal = () => {
    setSelectedParent(null);
    setParentSearchQuery('');
    setShowParentDropdown(false);
    setSelectedStudent(null);
    setStudentSearchQuery('');
    setShowStudentDropdown(false);
    setShowAddModal(true);
  };

  // Kích hoạt / Tạm khóa liên kết
  const handleToggleStatus = async (item: FamilyLinkItem) => {
    const nextStatus = !item.status;
    const res = await familyService.updateLinkStatus(item.id, nextStatus);
    if (res.success) {
      setLinks((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, status: nextStatus } : l))
      );
      showToast(
        nextStatus
          ? 'Đã mở khóa liên kết Phụ huynh - Học sinh!'
          : 'Đã tạm khóa liên kết này!'
      );
    } else {
      showToast(res.message || 'Cập nhật trạng thái thất bại!', 'error');
    }
  };

  // Tạo liên kết thủ công
  const handleCreateLink = async () => {
    if (!selectedParent || !selectedStudent) {
      showToast('Vui lòng chọn đầy đủ Phụ huynh và Học sinh!', 'error');
      return;
    }

    setIsSubmitting(true);
    const res = await familyService.createLink({
      parentId: selectedParent.id,
      studentId: selectedStudent.id,
      status: true,
    });
    setIsSubmitting(false);

    if (res.success) {
      setShowAddModal(false);
      showToast(`Đã liên kết "${selectedParent.fullName}" với học sinh "${selectedStudent.fullName}"!`);
      fetchAllData();
    } else {
      showToast(res.message || 'Tạo liên kết thất bại!', 'error');
    }
  };

  // Xóa liên kết
  const handleConfirmDelete = async () => {
    if (!deletingLink) return;
    setIsSubmitting(true);
    const res = await familyService.deleteLink(deletingLink.id);
    setIsSubmitting(false);

    if (res.success) {
      setLinks((prev) => prev.filter((l) => l.id !== deletingLink.id));
      showToast('Đã xóa liên kết ghép nối thành công!');
      setDeletingLink(null);
    } else {
      showToast(res.message || 'Xóa liên kết thất bại!', 'error');
    }
  };

  const formatParentCode = (id: number) => `PH2026-${String(id).padStart(4, '0')}`;
  const formatStudentCode = (id: number) => `HS2026-${String(id).padStart(4, '0')}`;

  // Lọc danh sách ghép nối chính
  const filteredLinks = links.filter((l) => {
    const query = search.toLowerCase().trim();
    const linkIdStr = String(l.id);
    const pName = (l.parent?.fullName || '').toLowerCase();
    const pPhone = l.parent?.phoneNumber || '';
    const pEmail = (l.parent?.email || '').toLowerCase();
    const pCode = formatParentCode(l.parentId).toLowerCase();
    const sName = (l.student?.fullName || '').toLowerCase();
    const sEmail = (l.student?.email || '').toLowerCase();
    const sCode = formatStudentCode(l.studentId).toLowerCase();

    const matchesSearch =
      !query ||
      linkIdStr === query ||
      `#${linkIdStr}` === query ||
      pName.includes(query) ||
      pPhone.includes(query) ||
      pEmail.includes(query) ||
      pCode.includes(query) ||
      sName.includes(query) ||
      sEmail.includes(query) ||
      sCode.includes(query);

    const matchesStatus =
      statusFilter === 'ALL'
        ? true
        : statusFilter === 'ACTIVE'
          ? l.status === true
          : l.status === false;

    return matchesSearch && matchesStatus;
  });

  // Lọc Phụ huynh trong Modal
  const filteredParentsInModal = parents.filter((p) => {
    const q = parentSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.fullName || '').toLowerCase().includes(q) ||
      formatParentCode(p.id).toLowerCase().includes(q) ||
      (p.phoneNumber || '').includes(q) ||
      (p.email || '').toLowerCase().includes(q)
    );
  });

  // Lọc Học sinh trong Modal
  const filteredStudentsInModal = students.filter((s) => {
    const q = studentSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (s.fullName || '').toLowerCase().includes(q) ||
      formatStudentCode(s.id).toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      (s.parentPhone || '').includes(q)
    );
  });

  const countActive = links.filter((l) => l.status === true).length;
  const countLocked = links.filter((l) => l.status === false).length;

  return (
    <div className="space-y-6 w-full">
      {/* Header Trang */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Quản lý Ghép nối Phụ huynh - Học sinh
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Quản trị viên tạo liên kết thủ công hoặc tự động đối chiếu số điện thoại phụ huynh trên hồ sơ học sinh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleAutoLink}
            disabled={isAutoLinking}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 stroke-[2] text-blue-600 ${isAutoLinking ? 'animate-spin' : ''}`} />
            <span>{isAutoLinking ? 'Đang quét SĐT...' : 'Tự động ghép theo SĐT'}</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors shadow-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
            <span>Tạo liên kết mới</span>
          </button>
        </div>
      </div>

      {/* Thẻ Thống kê Nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Tổng liên kết</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{links.length}</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Link2 className="w-5 h-5 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Đang hoạt động</span>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{countActive}</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Đang tạm khóa</span>
            <div className="text-2xl font-bold text-amber-600 mt-1">{countLocked}</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Lock className="w-5 h-5 stroke-[1.5]" />
          </div>
        </div>
      </div>

      {/* Bảng Danh sách Ghép nối */}
      <div className="bg-white border border-slate-200/80 rounded-lg shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 stroke-[1.5]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo Mã ID, Tên/SĐT Phụ huynh hoặc Tên/Mã HS..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-slate-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md px-3 py-1.5 focus:outline-none shadow-sm cursor-pointer"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đang tạm khóa</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-4 w-20">Mã ID</th>
                <th className="py-3 px-4 min-w-[240px]">Phụ huynh</th>
                <th className="py-3 px-4 w-12 text-center"></th>
                <th className="py-3 px-4 min-w-[260px]">Học sinh</th>
                <th className="py-3 px-4 w-28">Ngày tạo</th>
                <th className="py-3 px-4 w-32">Trạng thái</th>
                <th className="py-3 px-4 text-right pr-6 w-32">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Đang tải dữ liệu liên kết...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredLinks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    Không tìm thấy dữ liệu ghép nối phù hợp.
                  </td>
                </tr>
              ) : (
                filteredLinks.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-500 font-semibold whitespace-nowrap">
                      #{item.id}
                    </td>

                    <td className="py-3.5 px-4 font-medium text-slate-900">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span>{item.parent?.fullName || '—'}</span>
                        <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-normal">
                          {formatParentCode(item.parentId)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                        SĐT: <span className="text-slate-700 font-medium">{item.parent?.phoneNumber || 'Chưa có'}</span>
                        {item.parent?.email && (
                          <>
                            {' • '}Email: <span className="text-slate-600 font-mono">{item.parent.email}</span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                        <Link2 className="w-3.5 h-3.5" />
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-medium text-slate-900">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span>{item.student?.fullName || '—'}</span>
                        <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-normal">
                          {formatStudentCode(item.studentId)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                        Email: <span className="text-blue-600 font-mono">{item.student?.email || 'Chưa có'}</span>
                        {' • '}Lớp:{' '}
                        <span className="font-semibold text-slate-700">
                          {item.student?.classroomName ||
                            (item.student?.classroomId ? `ID ${item.student.classroomId}` : 'Chưa xếp lớp')}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateVN(item.createdAt) || '—'}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {item.status ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Đang hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <XCircle className="w-3 h-3" /> Đã tạm khóa
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right pr-6 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          onClick={() => handleToggleStatus(item)}
                          className={`w-7 h-7 inline-flex items-center justify-center rounded border transition-all ${
                            item.status
                              ? 'text-emerald-600 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                              : 'text-amber-600 bg-amber-50 border-amber-200 hover:bg-amber-100'
                          }`}
                          title={item.status ? 'Đang mở (Bấm để tạm khóa)' : 'Đang khóa (Bấm để mở khóa)'}
                        >
                          {item.status ? (
                            <Unlock className="w-3.5 h-3.5 stroke-[1.75]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                          )}
                        </button>

                        <button
                          onClick={() => setDeletingLink(item)}
                          className="w-7 h-7 inline-flex items-center justify-center text-slate-500 hover:text-red-600 bg-white border border-slate-200 rounded hover:bg-red-50 transition-all shadow-sm"
                          title="Hủy / Xóa ghép nối"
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

      {/* TOAST NOTIFICATION */}
      {toast &&
        createPortal(
          <div className="fixed bottom-5 right-5 z-[10000] flex items-center gap-2.5 px-4 py-3 bg-slate-900 text-white rounded-lg shadow-xl text-xs font-medium animate-in fade-in slide-in-from-bottom-3 duration-200">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 stroke-[2]" />
            ) : (
              <XCircle className="w-4 h-4 text-red-400 stroke-[2]" />
            )}
            <span>{toast.message}</span>
          </div>,
          document.body
        )}

      {/* MODAL TẠO LIÊN KẾT MỚI */}
      {showAddModal &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 overflow-visible">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-semibold text-slate-900">Tạo Ghép Nối Phụ Huynh - Học Sinh</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-400 hover:text-slate-700 p-1 rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                {/* 1. Ô NHẬP TÌM KIẾM PHỤ HUYNH */}
                <div className="relative">
                  <label className="block text-slate-700 font-medium mb-1">Tìm & Chọn Phụ huynh *</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Gõ tên, mã PH, SĐT hoặc Email phụ huynh..."
                      value={
                        selectedParent
                          ? `${selectedParent.fullName} - ${formatParentCode(selectedParent.id)} (${selectedParent.phoneNumber || 'Chưa có SĐT'})`
                          : parentSearchQuery
                      }
                      onChange={(e) => {
                        setSelectedParent(null);
                        setParentSearchQuery(e.target.value);
                        setShowParentDropdown(true);
                      }}
                      onFocus={() => setShowParentDropdown(true)}
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 font-medium"
                    />
                    {selectedParent && (
                      <button
                        onClick={() => {
                          setSelectedParent(null);
                          setParentSearchQuery('');
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {showParentDropdown && !selectedParent && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-48 overflow-y-auto z-[10001] divide-y divide-slate-100">
                      {filteredParentsInModal.length === 0 ? (
                        <div className="p-3 text-center text-slate-400">Không tìm thấy phụ huynh nào</div>
                      ) : (
                        filteredParentsInModal.map((p) => (
                          <div
                            key={p.id}
                            onClick={() => {
                              setSelectedParent(p);
                              setShowParentDropdown(false);
                            }}
                            className="p-2.5 hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <div className="font-semibold text-slate-900 flex items-center gap-2">
                              <span>{p.fullName}</span>
                              <span className="font-mono text-[10px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                {formatParentCode(p.id)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              SĐT: {p.phoneNumber || 'Chưa có'} • Email: {p.email || 'Chưa có'}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Icon liên kết */}
                <div className="flex justify-center">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 border">
                    <Link2 className="w-4 h-4" />
                  </div>
                </div>

                {/* 2. Ô NHẬP TÌM KIẾM HỌC SINH */}
                <div className="relative">
                  <label className="block text-slate-700 font-medium mb-1">Tìm & Chọn Học sinh *</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Gõ tên, Email hoặc Mã học sinh..."
                      value={
                        selectedStudent
                          ? `${selectedStudent.fullName} - ${formatStudentCode(selectedStudent.id)} (${selectedStudent.email || 'Chưa có email'})`
                          : studentSearchQuery
                      }
                      onChange={(e) => {
                        setSelectedStudent(null);
                        setStudentSearchQuery(e.target.value);
                        setShowStudentDropdown(true);
                      }}
                      onFocus={() => setShowStudentDropdown(true)}
                      className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:bg-white focus:border-slate-400 font-medium"
                    />
                    {selectedStudent && (
                      <button
                        onClick={() => {
                          setSelectedStudent(null);
                          setStudentSearchQuery('');
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {showStudentDropdown && !selectedStudent && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-48 overflow-y-auto z-[10001] divide-y divide-slate-100">
                      {filteredStudentsInModal.length === 0 ? (
                        <div className="p-3 text-center text-slate-400">Không tìm thấy học sinh nào</div>
                      ) : (
                        filteredStudentsInModal.map((s) => (
                          <div
                            key={s.id}
                            onClick={() => {
                              setSelectedStudent(s);
                              setShowStudentDropdown(false);
                            }}
                            className="p-2.5 hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <div className="font-semibold text-slate-900 flex items-center gap-2">
                              <span>{s.fullName}</span>
                              <span className="font-mono text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                {formatStudentCode(s.id)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Email: {s.email || 'Chưa có'}
                              {s.parentPhone ? ` • SĐT PH trên hồ sơ: ${s.parentPhone}` : ''}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md font-medium"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleCreateLink}
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 font-semibold disabled:opacity-60"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Xác nhận ghép nối'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL XÁC NHẬN HỦY LIÊN KẾT */}
      {deletingLink &&
        createPortal(
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-sm w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150">
              <div className="flex items-center gap-3 text-red-600">
                <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                  <Unlink className="w-5 h-5 stroke-[1.5]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Xác nhận hủy liên kết</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Phụ huynh sẽ không thể xem tiến trình của học sinh này nữa.
                  </p>
                </div>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1">
                <div>
                  Phụ huynh: <strong className="text-slate-900">{deletingLink.parent?.fullName}</strong> (
                  {deletingLink.parent?.phoneNumber || 'Chưa có SĐT'})
                </div>
                <div>
                  Học sinh: <strong className="text-slate-900">{deletingLink.student?.fullName}</strong> (
                  {deletingLink.student?.email || formatStudentCode(deletingLink.studentId)})
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setDeletingLink(null)}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md font-medium"
                >
                  Hủy bỏ
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 font-medium disabled:opacity-60"
                >
                  {isSubmitting ? 'Đang xóa...' : 'Xóa ghép nối'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};