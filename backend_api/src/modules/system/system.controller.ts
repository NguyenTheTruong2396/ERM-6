import { Request, Response } from 'express';
import { SystemService } from './system.service';
import { UpdateSystemSettingDTO } from './system.dto';

export const SystemController = {
  // GET /api/system/public
  async getPublicSettings(_req: Request, res: Response) {
    try {
      const data = await SystemService.getPublicSettings();
      return res.status(200).json({
        success: true,
        message: 'Get public system settings successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // GET /api/system (Admin)
  async getSettings(_req: Request, res: Response) {
    try {
      const data = await SystemService.getSettings();
      return res.status(200).json({
        success: true,
        message: 'Get system settings successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // PATCH /api/system (Admin)
  async updateSettings(req: Request, res: Response) {
    try {
      const dto: UpdateSystemSettingDTO = req.body || {};
      const data = await SystemService.updateSettings(dto);
      return res.status(200).json({
        success: true,
        message: 'System settings updated successfully!',
        data,
      });
    } catch (error: any) {
      if (error.message === 'SYSTEM_SETTING_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          message: 'Không tìm thấy cấu hình hệ thống!',
        });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
  },
};
