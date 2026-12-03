import React from 'react';
import { Menu } from 'lucide-react';

interface HeaderProps {
  onToggleMobile: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobile }) => {
  return (
    <header className="h-20 bg-white border-b border-slate-200/80 flex items-center justify-between px-6 sm:px-10 flex-shrink-0 font-sans relative z-30 select-none">
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleMobile}
          className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 md:hidden transition-colors"
          title="Mở menu"
        >
          <Menu className="w-6 h-6 stroke-[2]" />
        </button>

        <div className="flex flex-col">
          <span className="text-base font-extrabold text-slate-900 tracking-tight">
            English Road Map 6
          </span>
        </div>
      </div>
    </header>
  );
};
