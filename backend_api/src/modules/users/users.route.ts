import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { UsersController } from './users.controller';
import { authenticateToken, authorizeRoles } from '../../shared/middlewares/auth.middleware';

const router = Router();
const ADMIN_ROLE_ID = 1;

// Cấu hình multer đọc file Excel trực tiếp trong bộ nhớ (tối đa 5MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Multer lưu file ảnh đại diện vào thư mục uploads/avatars
const avatarDir = path.join(process.cwd(), 'uploads', 'avatars');
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, avatarDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const userId = req.user?.userId || 'user';
    cb(null, `avatar_${userId}_${Date.now()}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/octet-stream'];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận file ảnh (.jpg, .jpeg, .png, .webp)!'));
    }
  },
});

router.use(authenticateToken);

// ================= NHÓM 1: CÁ NHÂN TỰ QUẢN LÝ =================
router.get('/me', UsersController.getMe);
router.put('/me', UsersController.updateMe);
router.patch('/me', UsersController.updateMe);
router.post('/me/avatar', uploadAvatar.single('avatar'), UsersController.uploadAvatar);
router.put('/change-password', UsersController.changePassword);
router.post('/change-password', UsersController.changePassword);

// ================= NHÓM 2: IMPORT EXCEL HỌC SINH (Đặt trước /:id) =================
router.get('/import-template', authorizeRoles(ADMIN_ROLE_ID), UsersController.downloadImportTemplate);
router.post(
  '/import-students',
  authorizeRoles(ADMIN_ROLE_ID),
  upload.single('file'),
  UsersController.importStudentsExcel
);

// ================= NHÓM 3: ADMIN QUẢN TRỊ USER =================
router.get('/', authorizeRoles(ADMIN_ROLE_ID), UsersController.getAllUsers);
router.get('/:id', authorizeRoles(ADMIN_ROLE_ID), UsersController.getUserById);
router.post('/', authorizeRoles(ADMIN_ROLE_ID), UsersController.createUser);
router.put('/:id', authorizeRoles(ADMIN_ROLE_ID), UsersController.updateUser);
router.patch('/:id', authorizeRoles(ADMIN_ROLE_ID), UsersController.updateUser);
router.delete('/:id', authorizeRoles(ADMIN_ROLE_ID), UsersController.deleteUser);

export default router;