import dbPool from '../../config/database';

const SCHEMA = 'user_management';

export interface IUser {
  id: number;
  email: string | null;
  phone_number: string | null;
  parent_phone: string | null;
  password_hash: string | null;
  full_name: string;
  role_id: number;
  classroom_id: number | null;
  classroom_name?: string | null;
  avatar_url: string | null;
  dob: Date | null;
  gender: boolean;
  is_active: boolean;
  must_change_password: boolean;
  created_at: Date;
  updated_at: Date;
  google_id: string | null;
}

export interface CreateUserFields {
  email: string | null;
  phone_number: string | null;
  parent_phone: string | null;
  password_hash: string | null;
  full_name: string;
  role_id: number;
  classroom_id: number | null;
  avatar_url: string | null;
  dob: string | null;
  gender: boolean;
  is_active: boolean;
  must_change_password?: boolean;
}

export interface UpdateUserFields {
  email?: string | null;
  phone_number?: string | null;
  parent_phone?: string | null;
  password_hash?: string | null;
  full_name?: string;
  role_id?: number;
  classroom_id?: number | null;
  avatar_url?: string | null;
  dob?: string | null;
  gender?: boolean;
  is_active?: boolean;
  must_change_password?: boolean;
}

export const UsersModel = {
  async findById(userId: number): Promise<IUser | null> {
    const res = await dbPool.query<IUser>(
      `SELECT u.*, c.name AS classroom_name
       FROM ${SCHEMA}.users u
       LEFT JOIN ${SCHEMA}.classroom c ON c.id = u.classroom_id
       WHERE u.id = $1
       LIMIT 1`,
      [userId]
    );
    return res.rows[0] || null;
  },

  async findByEmailExcludeUser(email: string, excludeUserId?: number): Promise<IUser | null> {
    if (excludeUserId) {
      const res = await dbPool.query<IUser>(
        `SELECT * FROM ${SCHEMA}.users WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1`,
        [email, excludeUserId]
      );
      return res.rows[0] || null;
    }
    const res = await dbPool.query<IUser>(
      `SELECT * FROM ${SCHEMA}.users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email]
    );
    return res.rows[0] || null;
  },

  async findByPhoneExcludeUser(phoneNumber: string, excludeUserId?: number): Promise<IUser | null> {
    if (excludeUserId) {
      const res = await dbPool.query<IUser>(
        `SELECT * FROM ${SCHEMA}.users WHERE phone_number = $1 AND id <> $2 LIMIT 1`,
        [phoneNumber, excludeUserId]
      );
      return res.rows[0] || null;
    }
    const res = await dbPool.query<IUser>(
      `SELECT * FROM ${SCHEMA}.users WHERE phone_number = $1 LIMIT 1`,
      [phoneNumber]
    );
    return res.rows[0] || null;
  },

  async findAllWithFilter(filters: {
    page: number;
    limit: number;
    search?: string;
    roleId?: number;
    isActive?: boolean;
  }): Promise<{ rows: IUser[]; total: number }> {
    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (filters.search) {
      conditions.push(`(full_name ILIKE $${idx} OR email ILIKE $${idx} OR phone_number ILIKE $${idx})`);
      values.push(`%${filters.search}%`);
      idx++;
    }
    if (filters.roleId !== undefined) {
      conditions.push(`role_id = $${idx++}`);
      values.push(filters.roleId);
    }
    if (filters.isActive !== undefined) {
      conditions.push(`is_active = $${idx++}`);
      values.push(filters.isActive);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.limit;

    const countRes = await dbPool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM ${SCHEMA}.users ${whereClause}`,
      values
    );
    const total = parseInt(countRes.rows[0]?.count || '0', 10);

    const dataRes = await dbPool.query<IUser>(
      `SELECT * FROM ${SCHEMA}.users
       ${whereClause}
       ORDER BY id DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...values, filters.limit, offset]
    );

    return { rows: dataRes.rows, total };
  },

  async createUser(data: CreateUserFields): Promise<IUser> {
    const res = await dbPool.query<IUser>(
      `INSERT INTO ${SCHEMA}.users
       (email, phone_number, parent_phone, password_hash, full_name, role_id, classroom_id, avatar_url, dob, gender, is_active, must_change_password)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        data.email,
        data.phone_number,
        data.parent_phone,
        data.password_hash,
        data.full_name,
        data.role_id,
        data.classroom_id,
        data.avatar_url,
        data.dob,
        data.gender,
        data.is_active,
        data.must_change_password ?? false,
      ]
    );
    return res.rows[0];
  },

  async updateUser(userId: number, fields: UpdateUserFields): Promise<IUser | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (fields.email !== undefined) {
      updates.push(`email = $${paramIndex++}`);
      values.push(fields.email);
    }
    if (fields.phone_number !== undefined) {
      updates.push(`phone_number = $${paramIndex++}`);
      values.push(fields.phone_number);
    }
    if (fields.parent_phone !== undefined) {
      updates.push(`parent_phone = $${paramIndex++}`);
      values.push(fields.parent_phone);
    }
    if (fields.password_hash !== undefined) {
      updates.push(`password_hash = $${paramIndex++}`);
      values.push(fields.password_hash);
    }
    if (fields.full_name !== undefined) {
      updates.push(`full_name = $${paramIndex++}`);
      values.push(fields.full_name);
    }
    if (fields.role_id !== undefined) {
      updates.push(`role_id = $${paramIndex++}`);
      values.push(fields.role_id);
    }
    if (fields.classroom_id !== undefined) {
      updates.push(`classroom_id = $${paramIndex++}`);
      values.push(fields.classroom_id);
    }
    if (fields.avatar_url !== undefined) {
      updates.push(`avatar_url = $${paramIndex++}`);
      values.push(fields.avatar_url);
    }
    if (fields.dob !== undefined) {
      updates.push(`dob = $${paramIndex++}`);
      values.push(fields.dob);
    }
    if (fields.gender !== undefined) {
      updates.push(`gender = $${paramIndex++}`);
      values.push(fields.gender);
    }
    if (fields.is_active !== undefined) {
      updates.push(`is_active = $${paramIndex++}`);
      values.push(fields.is_active);
    }
    if (fields.must_change_password !== undefined) {
      updates.push(`must_change_password = $${paramIndex++}`);
      values.push(fields.must_change_password);
    }

    if (updates.length === 0) {
      return this.findById(userId);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const res = await dbPool.query<IUser>(
      `UPDATE ${SCHEMA}.users
       SET ${updates.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING *`,
      values
    );
    return res.rows[0] || null;
  },

  async updatePasswordById(userId: number, newPasswordHash: string): Promise<void> {
    await dbPool.query(
      `UPDATE ${SCHEMA}.users
       SET password_hash = $1, must_change_password = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [newPasswordHash, userId]
    );
  },

  async softDeleteById(userId: number): Promise<IUser | null> {
    const res = await dbPool.query<IUser>(
      `UPDATE ${SCHEMA}.users
       SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [userId]
    );
    return res.rows[0] || null;
  },
};