import React, { useState, useRef, useEffect } from 'react';
import {
    Camera,
    User,
    Mail,
    Phone,
    Lock,
    CheckCircle2,
    AlertCircle,
    Eye,
    EyeOff,
    Save,
    ShieldCheck,
    BadgeCheck,
    GraduationCap,
    Users,
    Loader2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { authService } from '@shared/services/authService';
import { userService } from '../../services/userService';

export const TeacherProfilePage: React.FC = () => {
    const cachedUser = authService.getCurrentUser();

    const [teacherId, setTeacherId] = useState<number | null>(cachedUser?.id ?? null);
    const [name, setName] = useState<string>(cachedUser?.fullName || 'Giáo viên ERM-6');
    const [email, setEmail] = useState<string>(cachedUser?.email || '');
    const [phone, setPhone] = useState<string>(cachedUser?.phoneNumber || '');
    const [avatarUrl, setAvatarUrl] = useState<string>(cachedUser?.avatarUrl || '');

    // State loading & thông báo
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [isSavingInfo, setIsSavingInfo] = useState(false);
    const [isChangingPassword, setIsChangingPassword] = useState(false);

    const [infoMessage, setInfoMessage] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);

    // State đổi mật khẩu
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Tải thông tin giáo viên mới nhất từ Backend
    useEffect(() => {
        let isMounted = true;
        const loadProfile = async () => {
            const res = await userService.getMyProfile();
            if (!isMounted || !res.success || !res.data) return;
            const u = res.data;
            setTeacherId(u.id);
            setName(u.fullName || 'Giáo viên ERM-6');
            setEmail(u.email || '');
            setPhone(u.phoneNumber || '');
            setAvatarUrl(u.avatarUrl || '');
            syncLegacyProfileCache(u.fullName, u.email || '', u.phoneNumber || '', u.avatarUrl || '');
        };
        loadProfile();
        return () => {
            isMounted = false;
        };
    }, []);

    // Đồng bộ cache để Header/Sidebar cập nhật tên và avatar ngay lập tức
    const syncLegacyProfileCache = (
        fullName: string,
        userEmail: string,
        phoneNumber: string,
        avatar: string
    ) => {
        localStorage.setItem(
            'erm6_teacher_profile',
            JSON.stringify({
                name: fullName,
                email: userEmail,
                phone: phoneNumber,
                avatarUrl: avatar,
            })
        );
        window.dispatchEvent(new Event('teacherProfileUpdated'));
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingAvatar(true);
        setInfoMessage(null);
        const res = await userService.uploadAvatar(file);
        setIsUploadingAvatar(false);

        if (res.success && res.data) {
            const newAvatar = res.data.avatarUrl || '';
            setAvatarUrl(newAvatar);
            syncLegacyProfileCache(name, email, phone, newAvatar);
            setInfoMessage({ type: 'success', text: 'Đã cập nhật ảnh đại diện thành công!' });
            setTimeout(() => setInfoMessage(null), 3000);
        } else {
            setInfoMessage({ type: 'error', text: res.message || 'Tải ảnh đại diện thất bại!' });
        }

        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSaveInfo = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanName = name.trim();
        if (!cleanName) {
            setInfoMessage({ type: 'error', text: 'Tên hiển thị giáo viên không được để trống!' });
            return;
        }

        setIsSavingInfo(true);
        setInfoMessage(null);
        const res = await userService.updateMyProfile({
            fullName: cleanName,
            phoneNumber: phone.trim() || null,
        });
        setIsSavingInfo(false);

        if (res.success && res.data) {
            const u = res.data;
            setName(u.fullName);
            setPhone(u.phoneNumber || '');
            syncLegacyProfileCache(u.fullName, u.email || email, u.phoneNumber || '', u.avatarUrl || avatarUrl);
            setInfoMessage({ type: 'success', text: 'Đã lưu thay đổi vào hệ thống!' });
            setTimeout(() => setInfoMessage(null), 3000);
        } else {
            setInfoMessage({ type: 'error', text: res.message || 'Cập nhật thông tin thất bại!' });
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordMessage({ type: 'error', text: 'Vui lòng nhập đầy đủ các trường mật khẩu.' });
            return;
        }
        if (newPassword.length < 6) {
            setPasswordMessage({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordMessage({ type: 'error', text: 'Xác nhận mật khẩu mới chưa khớp.' });
            return;
        }

        setIsChangingPassword(true);
        setPasswordMessage(null);
        const res = await userService.changePassword({
            oldPassword: currentPassword,
            newPassword,
        });
        setIsChangingPassword(false);

        if (res.success) {
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPasswordMessage({ type: 'success', text: 'Đã cập nhật mật khẩu thành công!' });
            setTimeout(() => setPasswordMessage(null), 3500);
        } else {
            setPasswordMessage({
                type: 'error',
                text: res.message || 'Đổi mật khẩu thất bại! Kiểm tra lại mật khẩu hiện tại.',
            });
        }
    };

    const initials = name.trim().slice(0, 1).toUpperCase() || 'G';
    const teacherCode = teacherId ? `GV-${String(teacherId).padStart(4, '0')}` : 'GV-ENG06';

    return (
        <div className="space-y-8 font-sans pb-10 select-none w-full">
            {/* Tiêu đề trang */}
            <div className="pb-1">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                    Hồ sơ cá nhân giáo viên
                </h1>
            </div>

            {/* Bố cục 12 cột */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Cột trái (4 cols) */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="lg:col-span-4 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs flex flex-col space-y-5"
                >
                    <div className="flex flex-col items-center text-center space-y-3.5">
                        <div className="relative group">
                            <div className="w-24 h-24 rounded-3xl bg-sky-600 text-white font-black text-3xl flex items-center justify-center overflow-hidden shadow-sm border-4 border-sky-50">
                                {isUploadingAvatar ? (
                                    <Loader2 className="w-7 h-7 animate-spin text-white" />
                                ) : avatarUrl ? (
                                    <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
                                ) : (
                                    initials
                                )}
                            </div>

                            <button
                                type="button"
                                disabled={isUploadingAvatar}
                                onClick={() => fileInputRef.current?.click()}
                                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-slate-900 text-white hover:bg-sky-600 disabled:opacity-50 flex items-center justify-center shadow-md transition-colors cursor-pointer"
                                title="Thay đổi ảnh đại diện"
                            >
                                <Camera className="w-3.5 h-3.5" />
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleAvatarChange}
                                className="hidden"
                            />
                        </div>

                        <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1.5 justify-center">
                                <h2 className="text-base font-black text-slate-900">{name}</h2>
                                <BadgeCheck className="w-4 h-4 text-sky-600" />
                            </div>
                            <p className="text-xs font-medium text-slate-500">{email || 'Chưa cập nhật email'}</p>
                        </div>

                        <div className="w-full flex flex-col gap-1.5 pt-1">
                            <button
                                type="button"
                                disabled={isUploadingAvatar}
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full py-2.5 px-4 rounded-xl bg-sky-50 hover:bg-sky-100 disabled:opacity-60 text-sky-700 text-xs font-extrabold transition-colors cursor-pointer"
                            >
                                {isUploadingAvatar ? 'Đang tải ảnh lên...' : 'Tải ảnh đại diện mới'}
                            </button>
                        </div>
                    </div>

                    {/* Chi tiết thông tin giảng dạy */}
                    <div className="border-t border-slate-100 pt-4 space-y-2.5 text-xs">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Thông tin giảng dạy
                        </div>

                        <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <span className="inline-flex items-center gap-2 font-semibold text-slate-500">
                                <User className="w-3.5 h-3.5 text-slate-400" /> Mã giáo viên
                            </span>
                            <span className="font-mono font-extrabold text-slate-900">{teacherCode}</span>
                        </div>

                        <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <span className="inline-flex items-center gap-2 font-semibold text-slate-500">
                                <Phone className="w-3.5 h-3.5 text-slate-400" /> Số điện thoại
                            </span>
                            <span className="font-extrabold text-slate-900">{phone || 'Chưa cập nhật'}</span>
                        </div>

                        <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <span className="inline-flex items-center gap-2 font-semibold text-slate-500">
                                <GraduationCap className="w-3.5 h-3.5 text-slate-400" /> Lớp phụ trách
                            </span>
                            <span className="font-extrabold text-sky-700">6A1, 6A2, 6A3</span>
                        </div>

                        <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50/80 border border-slate-100">
                            <span className="inline-flex items-center gap-2 font-semibold text-slate-500">
                                <Users className="w-3.5 h-3.5 text-slate-400" /> Tổng sĩ số
                            </span>
                            <span className="font-extrabold text-slate-900">90 học sinh</span>
                        </div>

                        <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                            <span className="font-semibold text-emerald-700">Trạng thái</span>
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Đang hoạt động
                            </span>
                        </div>
                    </div>
                </motion.div>

                {/* Cột phải (8 cols) */}
                <div className="lg:col-span-8 flex flex-col space-y-6">
                    {/* Form 1: Tên & Số điện thoại (Gmail khóa cố định) */}
                    <motion.form
                        onSubmit={handleSaveInfo}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.05 }}
                        className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                            <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-sky-600" />
                                <h3 className="text-sm font-black text-slate-900">Thông tin tài khoản</h3>
                            </div>
                            {infoMessage && (
                                <span
                                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1 rounded-xl ${
                                        infoMessage.type === 'success'
                                            ? 'text-emerald-600 bg-emerald-50'
                                            : 'text-rose-600 bg-rose-50'
                                    }`}
                                >
                                    {infoMessage.type === 'success' ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                        <AlertCircle className="w-3.5 h-3.5" />
                                    )}
                                    {infoMessage.text}
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-700">
                                    Tên hiển thị giáo viên
                                </label>
                                <div className="relative">
                                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        required
                                        placeholder="Nhập họ và tên..."
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500 transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-700">
                                    Địa chỉ Gmail (Cố định)
                                </label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="email"
                                        value={email}
                                        disabled
                                        title="Địa chỉ Gmail là định danh cố định, không thể thay đổi"
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-500 cursor-not-allowed"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-700">
                                    Số điện thoại
                                </label>
                                <div className="relative">
                                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="09xx xxx xxx"
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500 transition-all"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end pt-1">
                            <button
                                type="submit"
                                disabled={isSavingInfo}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-xs transition-all cursor-pointer"
                            >
                                {isSavingInfo ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Save className="w-4 h-4" />
                                )}
                                <span>{isSavingInfo ? 'Đang lưu...' : 'Lưu thông tin'}</span>
                            </button>
                        </div>
                    </motion.form>

                    {/* Form 2: Đổi mật khẩu */}
                    <motion.form
                        onSubmit={handleChangePassword}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.1 }}
                        className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-4"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-sky-600" />
                                <h3 className="text-sm font-black text-slate-900">Đổi mật khẩu</h3>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowPasswords(!showPasswords)}
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-sky-600 cursor-pointer"
                            >
                                {showPasswords ? (
                                    <>
                                        <EyeOff className="w-3.5 h-3.5" /> Ẩn mật khẩu
                                    </>
                                ) : (
                                    <>
                                        <Eye className="w-3.5 h-3.5" /> Hiện mật khẩu
                                    </>
                                )}
                            </button>
                        </div>

                        {passwordMessage && (
                            <div
                                className={`p-3 rounded-xl text-xs font-bold border ${
                                    passwordMessage.type === 'success'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                            >
                                {passwordMessage.text}
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-700">
                                    Mật khẩu hiện tại
                                </label>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPasswords ? 'text' : 'password'}
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        placeholder="Mật khẩu hiện tại..."
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500 transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-700">
                                    Mật khẩu mới
                                </label>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPasswords ? 'text' : 'password'}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Tối thiểu 6 ký tự..."
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500 transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-extrabold text-slate-700">
                                    Xác nhận mật khẩu mới
                                </label>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPasswords ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Nhập lại mật khẩu..."
                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500 transition-all"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end pt-1">
                            <button
                                type="submit"
                                disabled={isChangingPassword}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-extrabold shadow-xs transition-all cursor-pointer"
                            >
                                {isChangingPassword ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Lock className="w-4 h-4" />
                                )}
                                <span>{isChangingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}</span>
                            </button>
                        </div>
                    </motion.form>
                </div>
            </div>
        </div>
    );
};