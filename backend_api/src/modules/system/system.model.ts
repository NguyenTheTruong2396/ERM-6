import dbPool from '../../config/database';

const SYS_SCHEMA = 'system_management';

export interface ISystemSetting {
  id: number;
  logo_app: string | null;
  smtp_email: string | null;
  smtp_password: string | null;
  sms_gateway_token: string | null;
  sms_gateway_url: string | null;
  theme: string | null;
  default_time_exam: number | null;
  mastery_threshold: string | number | null;
  is_active: boolean | null;
}

export interface UpdateSystemSettingFields {
  logo_app?: string | null;
  smtp_email?: string | null;
  smtp_password?: string | null;
  sms_gateway_token?: string | null;
  sms_gateway_url?: string | null;
  theme?: string | null;
  default_time_exam?: number | null;
  mastery_threshold?: number | null;
  is_active?: boolean | null;
}

export const SystemModel = {
  async findSetting(): Promise<ISystemSetting | null> {
    const res = await dbPool.query<ISystemSetting>(
      `SELECT *
       FROM ${SYS_SCHEMA}.setting
       WHERE id = 1
       LIMIT 1`
    );
    return res.rows[0] || null;
  },

  async ensureDefaultSetting(): Promise<ISystemSetting> {
    const existing = await this.findSetting();
    if (existing) return existing;

    await dbPool.query(
      `INSERT INTO ${SYS_SCHEMA}.setting (id)
       VALUES (1)
       ON CONFLICT (id) DO NOTHING`
    );

    const created = await this.findSetting();
    if (!created) {
      throw new Error('Không thể khởi tạo cấu hình hệ thống mặc định!');
    }
    return created;
  },

  async updateSetting(fields: UpdateSystemSettingFields): Promise<ISystemSetting> {
    await this.ensureDefaultSetting();

    const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
    if (entries.length === 0) {
      throw new Error('Không có trường dữ liệu hợp lệ để cập nhật!');
    }

    const setClauses: string[] = [];
    const values: any[] = [];
    let idx = 1;

    for (const [column, value] of entries) {
      setClauses.push(`${column} = $${idx++}`);
      values.push(value);
    }

    values.push(1);
    const res = await dbPool.query<ISystemSetting>(
      `UPDATE ${SYS_SCHEMA}.setting
       SET ${setClauses.join(', ')}
       WHERE id = $${idx}
       RETURNING *`,
      values
    );

    if (!res.rows[0]) {
      throw new Error('SYSTEM_SETTING_NOT_FOUND');
    }

    return res.rows[0];
  },
};
