import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import {
  X, UploadCloud, FileSpreadsheet, Download, CheckCircle2, AlertCircle, Loader2
} from 'lucide-react';
import { userService } from '../../../services/userService';

interface ImportExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg?: string) => void;
}

interface CreatedStudentItem {
  row: number;
  id: number;
  fullName: string;
  email: string;
  generatedPassword: string;
  classroomId: number | null;
  parentPhone: string | null;
}

export const ImportExcelModal: React.FC<ImportExcelModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    failedCount: number;
    createdStudents: CreatedStudentItem[];
    errors: any[];
  } | null>(null);

  if (!isOpen) return null;

  const handleDownloadAccountsExcel = (students: CreatedStudentItem[]) => {
    if (!students || students.length === 0) return;

    const exportRows = students.map((st, index) => ({
      'STT': index + 1,
      'Họ và tên': st.fullName,
      'Email đăng nhập': st.email,
      'Mật khẩu lần đầu': st.generatedPassword,
      'Mã lớp': st.classroomId ?? 'Chưa xếp lớp',
      'SĐT phụ huynh': st.parentPhone ?? '',
      'Ghi chú': 'Đổi mật khẩu ở lần đăng nhập đầu tiên',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    worksheet['!cols'] = [
      { wch: 6 },
      { wch: 26 },
      { wch: 30 },
      { wch: 20 },
      { wch: 14 },
      { wch: 16 },
      { wch: 36 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Tai_Khoan_Hoc_Sinh');
    const dateTag = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Tai_Khoan_Mat_Khau_HS_${dateTag}.xlsx`);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setErrorMsg('Vui lòng chọn file Excel trước khi tiến hành nhập!');
      return;
    }

    setErrorMsg(null);
    setIsUploading(true);
    const res = await userService.importStudentsExcel(selectedFile);
    setIsUploading(false);

    if (res.success && res.data) {
      const created: CreatedStudentItem[] = res.data.createdStudents || [];
      setImportResult({
        importedCount: res.data.successCount ?? created.length,
        failedCount: res.data.failedCount ?? 0,
        createdStudents: created,
        errors: res.data.errors || [],
      });

      if (created.length > 0) {
        handleDownloadAccountsExcel(created);
      }
      onSuccess(res.message);
    } else {
      setErrorMsg(res.message || 'Nhập danh sách thất bại!');
    }
  };

  const handleResetAndClose = () => {
    setSelectedFile(null);
    setErrorMsg(null);
    setImportResult(null);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[9999] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-xl w-full p-6 space-y-4 border border-slate-200 shadow-2xl animate-in fade-in duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Nhập danh sách học sinh từ Excel</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Hệ thống tự động tạo tài khoản, sinh mật khẩu lần đầu và xuất file Excel bàn giao.
            </p>
          </div>
          <button onClick={handleResetAndClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-md">
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {importResult ? (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  Đã tạo thành công {importResult.importedCount} tài khoản học sinh!
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  File Excel chứa thông tin đăng nhập và mật khẩu khởi tạo đã được tải xuống tự động.
                </div>
              </div>
            </div>

            {importResult.createdStudents.length > 0 && (
              <div className="border border-slate-200 rounded-lg overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Họ và tên</th>
                      <th className="py-2 px-3">Email đăng nhập</th>
                      <th className="py-2 px-3">Mật khẩu lần đầu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importResult.createdStudents.map((st, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium text-slate-900">{st.fullName}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{st.email}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-blue-700">
                          {st.generatedPassword}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                onClick={() => handleDownloadAccountsExcel(importResult.createdStudents)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải lại file Excel tài khoản (.xlsx)</span>
              </button>

              <button
                onClick={handleResetAndClose}
                className="px-4 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 font-medium"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 hover:border-slate-400 rounded-xl p-8 text-center cursor-pointer transition-colors bg-slate-50/50"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  setErrorMsg(null);
                }}
              />
              <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center mx-auto mb-3 shadow-sm">
                <UploadCloud className="w-5 h-5 text-slate-500 stroke-[1.5]" />
              </div>
              {selectedFile ? (
                <div className="text-xs font-medium text-slate-900 flex items-center justify-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>{selectedFile.name}</span>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-700 font-medium">
                    Kéo thả file .xlsx, .xls vào đây, hoặc <span className="underline">chọn file</span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">Dung lượng tối đa 5MB. Định dạng hỗ trợ: .xlsx, .xls</p>
                </>
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500">Chưa có file mẫu chuẩn?</span>
              <button
                type="button"
                onClick={() => userService.downloadStudentTemplate()}
                className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-slate-950"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải file mẫu Excel (.xlsx)</span>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={handleResetAndClose}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md font-medium"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleUpload}
                disabled={!selectedFile || isUploading}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 font-medium shadow-sm"
              >
                {isUploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isUploading ? 'Đang xử lý...' : 'Tiến hành nhập'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};