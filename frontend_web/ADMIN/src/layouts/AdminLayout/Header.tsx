import React from 'react';
import { Menu, Bell, LogOut, ExternalLink } from 'lucide-react';

interface HeaderProps {
  onToggleMobile: () => void;
}

const TEACHER_PORTAL_URL = import.meta.env.VITE_TEACHER_URL || 'http://localhost:3001';

export const Header: React.FC<HeaderProps> = ({ onToggleMobile }) => {
  // Lấy thông tin Admin đã đăng nhập từ localStorage
  const authUser = (() => {
    try {
      const str = localStorage.getItem('user');
      return str ? JSON.parse(str) : null;
    } catch {
      return null;
    }
  })();

  const adminName = authUser?.fullName || 'Quản trị viên';
  const adminEmail = authUser?.email || 'admin@erm6.edu.vn';
  const initials = adminName
    .split(' ')
    .filter(Boolean)
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AD';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('roleId');
    window.location.href = `${TEACHER_PORTAL_URL}/login`;
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-4 sm:px-8 flex-shrink-0">
      {/* Mobile Hamburger Button */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobile}
          className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 md:hidden transition-colors"
          title="Mở menu"
        >
          <Menu className="w-5 h-5 stroke-[1.5]" />
        </button>
        <div className="text-xs font-semibold text-slate-700 hidden sm:block">
          Hệ thống Quản trị ERM-6 <span className="text-slate-400 font-normal">| English Road Map 6</span>
        </div>
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-3">
        {/* Nút chuyển nhanh sang Cổng Giáo viên */}
        <a
          href={`${TEACHER_PORTAL_URL}/teacher/dashboard`}
          className="text-xs text-sky-600 hover:text-sky-800 flex items-center gap-1 font-semibold px-2.5 py-1.5 rounded-lg hover:bg-sky-50 border border-sky-200 transition-colors hidden sm:flex"
          title="Mở Cổng Giáo viên"
        >
          <span>Cổng Giáo viên</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>

        {/* Chuông thông báo hiệu ứng radar màu xanh lá nhấp nháy */}
        <button
          className="relative p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-50 transition-colors"
          title="Có thông báo mới"
        >
          <Bell className="w-4 h-4 stroke-[1.5]" />
          <span className="flex h-2.5 w-2.5 absolute top-1.5 right-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-white"></span>
          </span>
        </button>

        <div className="h-4 w-px bg-slate-200"></div>

        {/* Thông tin Quản trị viên */}
        <div className="flex items-center gap-2 pl-1" title={adminEmail}>
          <div className="w-8 h-8 rounded-full bg-sky-600 text-white font-bold text-xs flex items-center justify-center border border-sky-700 shadow-sm">
            {initials}
          </div>
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-bold text-slate-800 leading-tight">{adminName}</span>
            <span className="text-[10px] text-slate-400 leading-tight">Quản trị viên</span>
          </div>
        </div>

        {/* Nút Đăng xuất */}
        <button
          onClick={handleLogout}
          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors ml-1"
          title="Đăng xuất khỏi hệ thống"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
