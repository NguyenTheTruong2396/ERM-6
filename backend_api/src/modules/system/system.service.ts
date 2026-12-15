import { SystemModel, UpdateSystemSettingFields } from './system.model';
import {
  PublicSystemSettingResponseDTO,
  SystemSettingResponseDTO,
  toPublicSystemSettingDTO,
  toSystemSettingDTO,
  UpdateSystemSettingDTO,
} from './system.dto';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function pickValue<T>(primary: T | undefined, fallback: T | undefined): T | undefined {
  return primary !== undefined ? primary : fallback;
}

function normalizeNullableString(value: unknown, fieldName: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} phải là chuỗi ký tự hoặc null!`);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const SystemService = {
  async getSettings(): Promise<SystemSettingResponseDTO> {
    const setting = await SystemModel.ensureDefaultSetting();
    return toSystemSettingDTO(setting);
  },

  async getPublicSettings(): Promise<PublicSystemSettingResponseDTO> {
    const setting = await SystemModel.ensureDefaultSetting();
    return toPublicSystemSettingDTO(setting);
  },

  async updateSettings(dto: UpdateSystemSettingDTO): Promise<SystemSettingResponseDTO> {
    const fields: UpdateSystemSettingFields = {};

    const logoApp = normalizeNullableString(
      pickValue(dto.logoApp, dto.logo_app),
      'logoApp'
    );
    if (logoApp !== undefined) {
      fields.logo_app = logoApp;
    }

    const smtpEmail = normalizeNullableString(
      pickValue(dto.smtpEmail, dto.smtp_email),
      'smtpEmail'
    );
    if (smtpEmail !== undefined) {
      if (smtpEmail !== null && !EMAIL_REGEX.test(smtpEmail)) {
        throw new Error('smtpEmail không đúng định dạng email!');
      }
      fields.smtp_email = smtpEmail;
    }

    const smtpPassword = normalizeNullableString(
      pickValue(dto.smtpPassword, dto.smtp_password),
      'smtpPassword'
    );
    if (smtpPassword !== undefined) {
      fields.smtp_password = smtpPassword;
    }

    const smsGatewayToken = normalizeNullableString(
      pickValue(dto.smsGatewayToken, dto.sms_gateway_token),
      'smsGatewayToken'
    );
    if (smsGatewayToken !== undefined) {
      fields.sms_gateway_token = smsGatewayToken;
    }

    const smsGatewayUrl = normalizeNullableString(
      pickValue(dto.smsGatewayUrl, dto.sms_gateway_url),
      'smsGatewayUrl'
    );
    if (smsGatewayUrl !== undefined) {
      if (smsGatewayUrl !== null) {
        try {
          const parsed = new URL(smsGatewayUrl);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            throw new Error('Invalid protocol');
          }
        } catch {
          throw new Error('smsGatewayUrl phải là URL http/https hợp lệ!');
        }
      }
      fields.sms_gateway_url = smsGatewayUrl;
    }

    const rawTheme = dto.theme;
    if (rawTheme !== undefined) {
      if (rawTheme === null || typeof rawTheme !== 'string' || rawTheme.trim().length === 0) {
        throw new Error('theme phải là chuỗi không rỗng (ví dụ: light, dark)!');
      }
      const trimmedTheme = rawTheme.trim();
      if (trimmedTheme.length > 50) {
        throw new Error('theme không được vượt quá 50 ký tự!');
      }
      fields.theme = trimmedTheme;
    }

    const rawDefaultTimeExam = pickValue(dto.defaultTimeExam, dto.default_time_exam);
    if (rawDefaultTimeExam !== undefined) {
      if (rawDefaultTimeExam === null) {
        throw new Error('defaultTimeExam không được để null!');
      }
      const timeExam = Number(rawDefaultTimeExam);
      if (!Number.isInteger(timeExam) || timeExam < 1 || timeExam > 300) {
        throw new Error('defaultTimeExam phải là số nguyên từ 1 đến 300 (phút)!');
      }
      fields.default_time_exam = timeExam;
    }

    const rawMasteryThreshold = pickValue(dto.masteryThreshold, dto.mastery_threshold);
    if (rawMasteryThreshold !== undefined) {
      if (rawMasteryThreshold === null) {
        throw new Error('masteryThreshold không được để null!');
      }
      const threshold = Number(rawMasteryThreshold);
      if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
        throw new Error('masteryThreshold phải là số trong khoảng (0, 1] (ví dụ: 0.8)!');
      }
      fields.mastery_threshold = Number(threshold.toFixed(2));
    }

    const rawIsActive = pickValue(dto.isActive, dto.is_active);
    if (rawIsActive !== undefined) {
      if (typeof rawIsActive !== 'boolean') {
        throw new Error('isActive phải là giá trị boolean (true/false)!');
      }
      fields.is_active = rawIsActive;
    }

    if (Object.keys(fields).length === 0) {
      throw new Error('Vui lòng cung cấp ít nhất một trường cấu hình hợp lệ để cập nhật!');
    }

    const updated = await SystemModel.updateSetting(fields);
    return toSystemSettingDTO(updated);
  },
};
