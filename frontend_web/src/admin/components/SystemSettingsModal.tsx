import React, { useEffect, useState } from 'react';
import { X, Settings, Eye, EyeOff, Loader2, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import { adminApiService } from '../services/adminApiService';
import { themeService } from '@shared/services/themeService';

interface SystemSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FormState {
  logoApp: string;
  smtpEmail: string;
  smtpPassword: string;
  smsGatewayUrl: string;
  smsGatewayToken: string;
  theme: string;
  defaultTimeExam: string;
  masteryThreshold: string;
  isActive: boolean;
}

const INITIAL_FORM: FormState = {
  logoApp: '',
  smtpEmail: '',
  smtpPassword: '',
  smsGatewayUrl: '',
  smsGatewayToken: '',
  theme: 'light',
  defaultTimeExam: '45',
  masteryThreshold: '0.8',
  isActive: true,
};

export const SystemSettingsModal: React.FC<SystemSettingsModalProps> = ({ isOpen, onClose }) => {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [hasSmtpPassword, setHasSmtpPassword] = useState(false);
  const [hasSmsGatewayToken, setHasSmsGatewayToken] = useState(false);
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [showSmsToken, setShowSmsToken] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    const loadSettings = async () => {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      try {
        const res = await adminApiService.getSystemSettings(controller.signal);
        if (cancelled) return;

        if (res.success && res.data) {
          setForm({
            logoApp: res.data.logoApp ?? '',
            smtpEmail: res.data.smtpEmail ?? '',
            smtpPassword: '',
            smsGatewayUrl: res.data.smsGatewayUrl ?? '',
            smsGatewayToken: '',
            theme: res.data.theme || 'light',
            defaultTimeExam: String(res.data.defaultTimeExam ?? 45),
            masteryThreshold: String(res.data.masteryThreshold ?? 0.8),
            isActive: res.data.isActive ?? true,
          });
          setHasSmtpPassword(Boolean(res.data.hasSmtpPassword));
          setHasSmsGatewayToken(Boolean(res.data.hasSmsGatewayToken));
        } else {
          setErrorMsg(
            res.message ||
              'Không thể tải cấu hình hệ thống! Hãy đảm bảo Backend đã khởi động lại và có route /api/system.'
          );
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(
            err?.name === 'AbortError'
              ? 'Quá thời gian chờ phản hồi từ Backend (/api/system). Vui lòng kiểm tra server!'
              : err?.message || 'Lỗi khi tải cấu hình hệ thống!'
          );
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadSettings();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedTime = Number(form.defaultTimeExam);
    if (!Number.isInteger(parsedTime) || parsedTime < 1 || parsedTime > 300) {
      setErrorMsg('Thời gian làm bài mặc định phải là số nguyên từ 1 đến 300 phút.');
      return;
    }

    const parsedThreshold = Number(form.masteryThreshold);
    if (!Number.isFinite(parsedThreshold) || parsedThreshold <= 0 || parsedThreshold > 1) {
      setErrorMsg('Ngưỡng thành thạo phải nằm trong khoảng (0, 1], ví dụ: 0.8.');
      return;
    }

    const payload: {
      logoApp: string | null;
      smtpEmail: string | null;
      smtpPassword?: string;
      smsGatewayUrl: string | null;
      smsGatewayToken?: string;
      theme: string;
      defaultTimeExam: number;
      masteryThreshold: number;
      isActive: boolean;
    } = {
      logoApp: form.logoApp.trim() || null,
      smtpEmail: form.smtpEmail.trim() || null,
      smsGatewayUrl: form.smsGatewayUrl.trim() || null,
      theme: form.theme.trim() || 'light',
      defaultTimeExam: parsedTime,
      masteryThreshold: Number(parsedThreshold.toFixed(2)),
      isActive: form.isActive,
    };

    if (form.smtpPassword.trim()) {
      payload.smtpPassword = form.smtpPassword.trim();
    }
    if (form.smsGatewayToken.trim()) {
      payload.smsGatewayToken = form.smsGatewayToken.trim();
    }

    setSaving(true);
    const res = await adminApiService.updateSystemSettings(payload);
    setSaving(false);

    if (res.success && res.data) {
      themeService.applyTheme(res.data.theme);
      setHasSmtpPassword(Boolean(res.data.hasSmtpPassword));
      setHasSmsGatewayToken(Boolean(res.data.hasSmsGatewayToken));
      setForm((prev) => ({
        ...prev,
        smtpPassword: '',
        smsGatewayToken: '',
      }));
      setSuccessMsg('Đã lưu cấu hình hệ thống thành công!');
    } else {
      setErrorMsg(res.message || 'Cập nhật cấu hình hệ thống thất bại!');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Settings className="w-5 h-5 stroke-[1.75]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Cài đặt hệ thống</h2>
              <p className="text-xs text-slate-500">
                Chỉnh sửa thông số vận hành toàn hệ thống (Admin)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-slate-700" />
              <span className="text-sm">Đang tải cấu hình hệ thống...</span>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Giao diện & Logo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Logo ứng dụng (<span className="font-mono text-slate-500">logo_app</span>)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={form.logoApp}
                      onChange={(e) => setForm({ ...form, logoApp: e.target.value })}
                      placeholder="https://example.com/logo.png"
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                    {form.logoApp.trim() && (
                      <img
                        src={form.logoApp.trim()}
                        alt="Logo preview"
                        className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-slate-50 p-0.5 flex-shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Giao diện (<span className="font-mono text-slate-500">theme</span>)
                  </label>
                  <select
                    value={form.theme}
                    onChange={(e) => setForm({ ...form, theme: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  >
                    <option value="light">Sáng (light)</option>
                    <option value="dark">Tối (dark)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50/70">
                  <div>
                    <div className="text-xs font-semibold text-slate-700">
                      Trạng thái hệ thống (<span className="font-mono text-slate-500">is_active</span>)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Bật/tắt cấu hình hệ thống hiện hành
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.isActive}
                    onClick={() => setForm({ ...form, isActive: !form.isActive })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      form.isActive ? 'bg-slate-900' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        form.isActive ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Thông số học tập & kiểm tra */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Thời gian thi mặc định - phút (<span className="font-mono text-slate-500">default_time_exam</span>)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    step={1}
                    value={form.defaultTimeExam}
                    onChange={(e) => setForm({ ...form, defaultTimeExam: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ngưỡng thành thạo (<span className="font-mono text-slate-500">mastery_threshold</span>)
                  </label>
                  <input
                    type="number"
                    min={0.01}
                    max={1}
                    step={0.05}
                    value={form.masteryThreshold}
                    onChange={(e) => setForm({ ...form, masteryThreshold: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  />
                </div>
              </div>

              {/* Cấu hình Email SMTP */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email SMTP (<span className="font-mono text-slate-500">smtp_email</span>)
                  </label>
                  <input
                    type="email"
                    value={form.smtpEmail}
                    onChange={(e) => setForm({ ...form, smtpEmail: e.target.value })}
                    placeholder="noreply@erm6.edu.vn"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mật khẩu SMTP (<span className="font-mono text-slate-500">smtp_password</span>)
                  </label>
                  <div className="relative">
                    <input
                      type={showSmtpPassword ? 'text' : 'password'}
                      value={form.smtpPassword}
                      onChange={(e) => setForm({ ...form, smtpPassword: e.target.value })}
                      placeholder={
                        hasSmtpPassword
                          ? '•••••••• (Để trống nếu giữ nguyên)'
                          : 'Nhập App Password SMTP'
                      }
                      className="w-full pl-3 pr-9 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSmtpPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showSmtpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Cấu hình SMS Gateway */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    SMS Gateway URL (<span className="font-mono text-slate-500">sms_gateway_url</span>)
                  </label>
                  <input
                    type="url"
                    value={form.smsGatewayUrl}
                    onChange={(e) => setForm({ ...form, smsGatewayUrl: e.target.value })}
                    placeholder="http://127.0.0.1:5001/api/sms/send"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    SMS Gateway Token (<span className="font-mono text-slate-500">sms_gateway_token</span>)
                  </label>
                  <div className="relative">
                    <input
                      type={showSmsToken ? 'text' : 'password'}
                      value={form.smsGatewayToken}
                      onChange={(e) => setForm({ ...form, smsGatewayToken: e.target.value })}
                      placeholder={
                        hasSmsGatewayToken
                          ? '•••••••• (Để trống nếu giữ nguyên)'
                          : 'Nhập SMS Gateway Token'
                      }
                      className="w-full pl-3 pr-9 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSmsToken((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showSmsToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={loading || saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Lưu cấu hình
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
