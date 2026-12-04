import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, X, Sun, Moon, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { authService } from '../../services/authService';
import { realtimeService } from '../../services/realtimeService';

const ADMIN_PORTAL_URL = import.meta.env.VITE_ADMIN_URL || 'http://localhost:3000';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const email = identity.trim();
    if (!email || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ Email và Mật khẩu!');
      return;
    }

    setIsLoading(true);

    try {
      const response = await authService.login(email, password);

      if (!response.success || !response.data) {
        setErrorMessage(response.message || 'Email hoặc mật khẩu không chính xác!');
        setIsLoading(false);
        return;
      }

      const { user, token } = response.data;

      // Lưu trữ thông tin đăng nhập vào localStorage
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('roleId', String(user.roleId));

      // PHÂN QUYỀN ĐIỀU HƯỚNG THEO ROLE_ID
      // role_id = 1: Admin
      // role_id = 2: Teacher
      // role_id = 3: Student (chỉ dùng app di động)
      // role_id = 4: Parent (chỉ dùng app di động)
      if (user.roleId === 1) {
        setSuccessMessage(`Đăng nhập thành công! Chào mừng Quản trị viên ${user.fullName}. Đang chuyển sang Cổng Quản trị...`);
        const encodedToken = encodeURIComponent(token);
        const encodedUser = encodeURIComponent(JSON.stringify(user));
        setTimeout(() => {
          window.location.href = `${ADMIN_PORTAL_URL}/admin/dashboard?token=${encodedToken}&user=${encodedUser}`;
        }, 1000);
      } else if (user.roleId === 2) {
        realtimeService.ensureConnected();
        setSuccessMessage(`Đăng nhập thành công! Chào mừng Giáo viên ${user.fullName}.`);
        setTimeout(() => {
          navigate('/teacher/dashboard');
        }, 800);
      } else {
        // Tài khoản học sinh hoặc phụ huynh
        authService.logout();
        setErrorMessage(
          `Tài khoản này có vai trò là ${user.roleId === 3 ? 'Học sinh' : 'Phụ huynh'}. Cổng web này chỉ dành cho Quản trị viên và Giáo viên. Vui lòng đăng nhập trên Ứng dụng Di động ERM-6!`
        );
        setIsLoading(false);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Đã xảy ra lỗi trong quá trình kết nối đến máy chủ.');
      setIsLoading(false);
    }
  };

  const handleForgotPassword = (e: React.MouseEvent) => {
    e.preventDefault();
    alert('Vui lòng liên hệ Quản trị viên nhà trường để được cấp lại mật khẩu.');
  };

  const isDark = theme === 'dark';

  return (
    <div className={`relative min-h-screen w-full flex items-center justify-center p-4 transition-colors duration-300 font-sans overflow-hidden ${isDark ? 'bg-[#0a1128]' : 'bg-slate-100'}`}>

      {/* NÚT DẤU X Ở GÓC TRÁI MÀN HÌNH ĐỂ TRỞ VỀ TRANG CHÍNH */}
      <button
        type="button"
        onClick={() => navigate('/')}
        title="Quay lại trang chính"
        className={`absolute top-6 left-6 z-20 p-2.5 rounded-full border transition-all duration-200 backdrop-blur-sm group ${isDark
          ? 'bg-blue-950/40 border-cyan-400/20 text-cyan-300/60 hover:text-white hover:bg-blue-900/60 hover:border-cyan-400/50'
          : 'bg-white/80 border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-white'
          }`}
      >
        <X className="w-5 h-5 stroke-[2] group-hover:scale-110 transition-transform" />
      </button>

      {/* LỚP NỀN: LOGO PHÓNG TO VÀ LÀM MỜ */}
      <div
        className={`absolute inset-0 bg-cover bg-center transition-opacity duration-300 scale-110 filter blur-2xl ${isDark ? 'opacity-40' : 'opacity-20'}`}
        style={{ backgroundImage: `url('/logo.png')` }}
      />
      <div className={`absolute inset-0 transition-colors duration-300 ${isDark ? 'bg-gradient-to-b from-[#0a1128]/80 via-[#0f2353]/85 to-[#0a1128]/95' : 'bg-gradient-to-b from-sky-50/70 via-blue-100/60 to-slate-100/90'}`} />

      {/* KHUNG ĐĂNG NHẬP CHÍNH GIỮA */}
      <div className={`relative z-10 w-full max-w-sm space-y-5 backdrop-blur-md p-6 sm:p-8 rounded-3xl border transition-all duration-300 ${isDark
        ? 'bg-[#132247]/80 border-cyan-500/30 shadow-[0_0_50px_rgba(6,182,212,0.15)]'
        : 'bg-white/90 border-blue-200 shadow-[0_10px_40px_rgba(14,165,233,0.15)]'
        }`}>

        {/* LOGO HIỂN THỊ CHÍNH GIỮA KHUNG */}
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className={`w-20 h-20 rounded-2xl p-1.5 border shadow-lg ${isDark
            ? 'bg-blue-950/60 border-cyan-400/40 shadow-cyan-500/20'
            : 'bg-blue-50 border-blue-200 shadow-blue-300/30'
            }`}>
            <img
              src="/logo.png"
              alt="Logo ERM 6"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <h2 className={`text-2xl font-black text-center tracking-wide pt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Đăng nhập hệ thống
          </h2>
          <p className={`text-xs text-center font-medium ${isDark ? 'text-cyan-200/70' : 'text-slate-500'}`}>
            Cổng dành cho Quản trị viên & Giáo viên
          </p>
        </div>

        {/* THÔNG BÁO LỖI NẾU CÓ */}
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* THÔNG BÁO THÀNH CÔNG NẾU CÓ */}
        {successMessage && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start gap-2.5 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-500" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Form Đăng nhập */}
        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Ô nhập Email */}
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Email
            </label>
            <input
              type="email"
              required
              disabled={isLoading}
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              placeholder="Nhập email"
              className={`w-full px-4 py-3 border rounded-xl text-sm transition-all font-medium focus:outline-none focus:ring-1 ${isDark
                ? 'bg-[#0b1736]/90 border-blue-400/30 text-white placeholder-slate-400 focus:border-cyan-400 focus:ring-cyan-400'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-blue-500'
                }`}
            />
          </div>

          {/* Ô nhập Mật khẩu & Con mắt & Nút Quên mật khẩu */}
          <div className="space-y-1.5">
            <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Mật khẩu
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                disabled={isLoading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className={`w-full pl-4 pr-11 py-3 border rounded-xl text-sm transition-all font-medium focus:outline-none focus:ring-1 ${isDark
                  ? 'bg-[#0b1736]/90 border-blue-400/30 text-white placeholder-slate-400 focus:border-cyan-400 focus:ring-cyan-400'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-blue-500'
                  }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors ${isDark ? 'text-cyan-300/70 hover:text-cyan-300' : 'text-slate-400 hover:text-slate-700'
                  }`}
              >
                {showPassword ? <EyeOff className="w-4 h-4 stroke-[1.5]" /> : <Eye className="w-4 h-4 stroke-[1.5]" />}
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleForgotPassword}
                className={`text-xs font-medium transition-colors ${isDark ? 'text-cyan-200/80 hover:text-white' : 'text-blue-600 hover:text-blue-800'
                  }`}
              >
                Quên mật khẩu?
              </button>
            </div>
          </div>

          {/* NÚT ĐĂNG NHẬP */}
          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-3 px-4 font-black text-sm rounded-xl transition-all uppercase tracking-wider active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg disabled:opacity-60 disabled:cursor-not-allowed ${isDark
              ? 'bg-gradient-to-r from-cyan-400 via-sky-500 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-slate-950 shadow-cyan-500/25'
              : 'bg-gradient-to-r from-blue-600 via-sky-600 to-cyan-500 hover:from-blue-700 hover:to-sky-500 text-white shadow-blue-500/30'
              }`}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <span>Đăng nhập</span>
            )}
          </button>
        </form>



      </div>

      {/* NÚT TRƯỢT ICON CHUYỂN DỔI THEME TỐI / SÁNG NẰM Ở GÓC DƯỚI BÊN PHẢI */}
      <button
        type="button"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        title={isDark ? "Chuyển sang Giao diện Sáng" : "Chuyển sang Giao diện Tối"}
        className={`fixed bottom-6 right-6 z-30 w-14 h-8 flex items-center rounded-full p-1 border shadow-lg transition-colors duration-300 backdrop-blur-md ${isDark
          ? 'bg-blue-950/80 border-cyan-400/40'
          : 'bg-slate-200 border-slate-300'
          }`}
      >
        <div
          className={`w-6 h-6 rounded-full flex items-center justify-center shadow-md transform transition-transform duration-300 ${isDark
            ? 'translate-x-6 bg-cyan-400 text-slate-950'
            : 'translate-x-0 bg-white text-indigo-600'
            }`}
        >
          {isDark ? (
            <Sun className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Moon className="w-3.5 h-3.5 fill-current" />
          )}
        </div>
      </button>

    </div>
  );
};
