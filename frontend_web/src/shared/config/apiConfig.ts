/**
 * Cấu hình domain Backend API tập trung cho toàn bộ hệ thống Web.
 * Khi deploy chỉ cần đặt biến môi trường VITE_API_BASE_URL trong file .env
 * hoặc thay đổi DEFAULT_API_ORIGIN tại đây.
 */
const DEFAULT_API_ORIGIN = 'http://localhost:5000';

const rawApiBase = (import.meta.env.VITE_API_BASE_URL || `${DEFAULT_API_ORIGIN}/api`).trim();

export const API_BASE_URL = rawApiBase.replace(/\/+$/, '');
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, '');
