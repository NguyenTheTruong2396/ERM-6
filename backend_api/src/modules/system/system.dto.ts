import { ISystemSetting } from './system.model';

export interface UpdateSystemSettingDTO {
  logoApp?: string | null;
  logo_app?: string | null;
  smtpEmail?: string | null;
  smtp_email?: string | null;
  smtpPassword?: string | null;
  smtp_password?: string | null;
  smsGatewayToken?: string | null;
  sms_gateway_token?: string | null;
  smsGatewayUrl?: string | null;
  sms_gateway_url?: string | null;
  theme?: string | null;
  defaultTimeExam?: number | null;
  default_time_exam?: number | null;
  masteryThreshold?: number | null;
  mastery_threshold?: number | null;
  isActive?: boolean | null;
  is_active?: boolean | null;
}

export interface SystemSettingResponseDTO {
  id: number;
  logoApp: string | null;
  smtpEmail: string | null;
  hasSmtpPassword: boolean;
  smsGatewayUrl: string | null;
  hasSmsGatewayToken: boolean;
  theme: string;
  defaultTimeExam: number;
  masteryThreshold: number;
  isActive: boolean;
}

export interface PublicSystemSettingResponseDTO {
  logoApp: string | null;
  theme: string;
  defaultTimeExam: number;
  masteryThreshold: number;
  isActive: boolean;
}

function normalizeThreshold(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) return 0.8;
  const num = Number(raw);
  if (Number.isNaN(num)) return 0.8;
  return num;
}

export function toSystemSettingDTO(row: ISystemSetting): SystemSettingResponseDTO {
  return {
    id: row.id,
    logoApp: row.logo_app ?? null,
    smtpEmail: row.smtp_email ?? null,
    hasSmtpPassword: Boolean(row.smtp_password && row.smtp_password.trim().length > 0),
    smsGatewayUrl: row.sms_gateway_url ?? null,
    hasSmsGatewayToken: Boolean(row.sms_gateway_token && row.sms_gateway_token.trim().length > 0),
    theme: row.theme || 'light',
    defaultTimeExam: row.default_time_exam ?? 45,
    masteryThreshold: normalizeThreshold(row.mastery_threshold),
    isActive: row.is_active ?? true,
  };
}

export function toPublicSystemSettingDTO(row: ISystemSetting): PublicSystemSettingResponseDTO {
  return {
    logoApp: row.logo_app ?? null,
    theme: row.theme || 'light',
    defaultTimeExam: row.default_time_exam ?? 45,
    masteryThreshold: normalizeThreshold(row.mastery_threshold),
    isActive: row.is_active ?? true,
  };
}
