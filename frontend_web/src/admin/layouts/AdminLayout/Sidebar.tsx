import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutGrid, Users, GraduationCap, HelpCircle,
  ChevronDown, X, Settings, Compass, Link2
} from 'lucide-react';
import { SystemSettingsModal } from '../../components/SystemSettingsModal';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const location = useLocation();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    users: location.pathname.startsWith('/admin/users'),
  });

  useEffect(() => {
    if (location.pathname.startsWith('/admin/users')) {
      setOpenMenus((prev) => ({ ...prev, users: true }));
    }
  }, [location.pathname]);

  const toggleSubmenu = (key: string) => {
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isParentActive = (prefix: string) => location.pathname.startsWith(prefix);

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-900/40 z-30 md:hidden"
        />
      )}

      <aside
        className={`
        fixed md:static inset-y-0 left-0 w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between z-40
        transform ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 transition-transform duration-200 ease-in-out flex-shrink-0
      `}
      >
        <div className="flex-1 flex flex-col min-h-0">
          {/* Logo & Brand */}
          <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100 flex-shrink-0">
            <div className="flex items-center space-x-3">
              <img
                src="/logo.png"
                alt="Logo ERM 6"
                className="w-8 h-8 rounded-lg object-cover shadow-sm"
              />
              <div>
                <div className="font-semibold text-slate-900 text-sm tracking-tight">ERM-6 Admin</div>
                <div className="text-[11px] text-slate-400 font-medium tracking-wide">CỔNG QUẢN TRỊ</div>
              </div>
            </div>
            <button onClick={onCloseMobile} className="p-1 text-slate-400 hover:text-slate-700 md:hidden">
              <X className="w-5 h-5 stroke-[1.5]" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* TỔNG QUAN */}
            <div>
              <div className="px-3 mb-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Tổng quan</div>
              <NavLink
                to="/admin/dashboard"
                onClick={onCloseMobile}
                className={({ isActive }) => `
                  flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-all
                  ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}
                `}
              >
                <LayoutGrid className="w-4 h-4 stroke-[1.5]" />
                <span>Tổng quan</span>
              </NavLink>
            </div>

            {/* ĐÀO TẠO & DỮ LIỆU */}
            <div>
              <div className="px-3 mb-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Đào tạo & Dữ liệu</div>
              <div className="space-y-1">
                {/* 1. Quản lý Người dùng */}
                <div>
                  <button
                    onClick={() => toggleSubmenu('users')}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      isParentActive('/admin/users')
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className={`w-4 h-4 stroke-[1.5] ${isParentActive('/admin/users') ? 'text-slate-900' : 'text-slate-400'}`} />
                      <span>Quản lý Người dùng</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 stroke-[1.5] transition-transform duration-200 ${
                        openMenus.users ? 'rotate-180' : ''
                      } ${isParentActive('/admin/users') ? 'text-slate-900' : 'text-slate-400'}`}
                    />
                  </button>

                  {openMenus.users && (
                    <div className="ml-4 pl-3 border-l border-slate-200/80 space-y-1 mt-1">
                      <NavLink
                        to="/admin/users/admins"
                        onClick={onCloseMobile}
                        className={({ isActive }) => `
                          block px-2.5 py-1.5 text-xs font-medium rounded-md transition-all
                          ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}
                        `}
                      >
                        Quản trị viên
                      </NavLink>
                      <NavLink
                        to="/admin/users/students"
                        onClick={onCloseMobile}
                        className={({ isActive }) => `
                          block px-2.5 py-1.5 text-xs font-medium rounded-md transition-all
                          ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}
                        `}
                      >
                        Học sinh
                      </NavLink>
                      <NavLink
                        to="/admin/users/teachers"
                        onClick={onCloseMobile}
                        className={({ isActive }) => `
                          block px-2.5 py-1.5 text-xs font-medium rounded-md transition-all
                          ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}
                        `}
                      >
                        Giáo viên
                      </NavLink>
                      <NavLink
                        to="/admin/users/parents"
                        onClick={onCloseMobile}
                        className={({ isActive }) => `
                          block px-2.5 py-1.5 text-xs font-medium rounded-md transition-all
                          ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}
                        `}
                      >
                        Phụ huynh
                      </NavLink>
                      <NavLink
                        to="/admin/users/parent-student-link"
                        onClick={onCloseMobile}
                        className={({ isActive }) => `
                          flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-all
                          ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'}
                        `}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Liên kết Phụ huynh - HS</span>
                      </NavLink>
                    </div>
                  )}
                </div>

                {/* 2. Lớp học & Phân công */}
                <NavLink
                  to="/admin/classes"
                  onClick={onCloseMobile}
                  className={({ isActive }) => `
                    flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-all
                    ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}
                  `}
                >
                  <GraduationCap className="w-4 h-4 stroke-[1.5]" />
                  <span>Lớp học & Phân công</span>
                </NavLink>

                {/* 3. Ngân hàng câu hỏi */}
                <NavLink
                  to="/admin/questions"
                  onClick={onCloseMobile}
                  className={({ isActive }) => `
                    flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-all
                    ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}
                  `}
                >
                  <HelpCircle className="w-4 h-4 stroke-[1.5]" />
                  <span>Ngân hàng câu hỏi</span>
                </NavLink>

                {/* 4. Lộ trình AI */}
                <NavLink
                  to="/admin/ai-roadmap/students"
                  onClick={onCloseMobile}
                  className={({ isActive }) => `
                    flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-all
                    ${isActive ? 'bg-slate-900 text-white font-semibold shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}
                  `}
                >
                  <Compass className="w-4 h-4 stroke-[1.5]" />
                  <span>Lộ trình AI học sinh</span>
                </NavLink>
              </div>
            </div>
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-slate-100 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Cài đặt hệ thống"
              className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-medium text-xs flex items-center justify-center border border-slate-200">
                  AD
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-slate-900">Quản trị viên</div>
                </div>
              </div>
              <Settings className="w-4 h-4 text-slate-400 hover:text-slate-700 stroke-[1.5]" />
            </button>
          </div>
        </div>
      </aside>

      <SystemSettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
};
