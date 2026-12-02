import dbPool from '../../config/database';
import { IParentStudentLinkRow, LinkListQueryDTO } from './family.dto';

export const FamilyModel = {
  // Lấy danh sách liên kết có phân trang, tìm kiếm và lọc trạng thái
  async findAllWithFilter(query: Required<Pick<LinkListQueryDTO, 'page' | 'limit'>> & LinkListQueryDTO) {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (query.search) {
      conditions.push(`(
        p.full_name ILIKE $${paramIndex} OR
        p.phone_number ILIKE $${paramIndex} OR
        p.email ILIKE $${paramIndex} OR
        s.full_name ILIKE $${paramIndex} OR
        s.email ILIKE $${paramIndex}
      )`);
      params.push(`%${query.search}%`);
      paramIndex++;
    }

    if (query.status !== undefined) {
      conditions.push(`psl.status = $${paramIndex}`);
      params.push(query.status);
      paramIndex++;
    }

    if (query.parentId !== undefined) {
      conditions.push(`psl.parent_id = $${paramIndex}`);
      params.push(query.parentId);
      paramIndex++;
    }

    if (query.studentId !== undefined) {
      conditions.push(`psl.student_id = $${paramIndex}`);
      params.push(query.studentId);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM user_management.parent_student_link psl
      JOIN user_management.users p ON p.id = psl.parent_id
      JOIN user_management.users s ON s.id = psl.student_id
      ${whereClause}
    `;
    const countRes = await dbPool.query(countQuery, params);
    const total: number = countRes.rows[0]?.total ?? 0;

    const dataQuery = `
      SELECT
        psl.id,
        psl.parent_id,
        psl.student_id,
        psl.status,
        psl.created_at,
        p.full_name AS parent_name,
        p.email AS parent_email,
        p.phone_number AS parent_phone,
        p.avatar_url AS parent_avatar,
        s.full_name AS student_name,
        s.email AS student_email,
        s.phone_number AS student_phone,
        s.avatar_url AS student_avatar,
        s.classroom_id AS student_classroom_id,
        c.name AS classroom_name
      FROM user_management.parent_student_link psl
      JOIN user_management.users p ON p.id = psl.parent_id
      JOIN user_management.users s ON s.id = psl.student_id
      LEFT JOIN user_management.classroom c ON c.id = s.classroom_id
      ${whereClause}
      ORDER BY psl.created_at DESC, psl.id DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const dataRes = await dbPool.query<IParentStudentLinkRow>(dataQuery, [
      ...params,
      query.limit,
      offset,
    ]);

    return { rows: dataRes.rows, total };
  },

  // Lấy chi tiết 1 liên kết theo ID
  async findById(linkId: number): Promise<IParentStudentLinkRow | null> {
    const query = `
      SELECT
        psl.id,
        psl.parent_id,
        psl.student_id,
        psl.status,
        psl.created_at,
        p.full_name AS parent_name,
        p.email AS parent_email,
        p.phone_number AS parent_phone,
        p.avatar_url AS parent_avatar,
        s.full_name AS student_name,
        s.email AS student_email,
        s.phone_number AS student_phone,
        s.avatar_url AS student_avatar,
        s.classroom_id AS student_classroom_id,
        c.name AS classroom_name
      FROM user_management.parent_student_link psl
      JOIN user_management.users p ON p.id = psl.parent_id
      JOIN user_management.users s ON s.id = psl.student_id
      LEFT JOIN user_management.classroom c ON c.id = s.classroom_id
      WHERE psl.id = $1
    `;
    const res = await dbPool.query<IParentStudentLinkRow>(query, [linkId]);
    return res.rows[0] ?? null;
  },

  // Kiểm tra cặp (parent_id, student_id) đã tồn tại chưa
  async findByParentAndStudent(parentId: number, studentId: number): Promise<IParentStudentLinkRow | null> {
    const res = await dbPool.query<IParentStudentLinkRow>(
      `SELECT * FROM user_management.parent_student_link WHERE parent_id = $1 AND student_id = $2`,
      [parentId, studentId]
    );
    return res.rows[0] ?? null;
  },

  // Tạo mới liên kết
  async createLink(parentId: number, studentId: number, status = true): Promise<IParentStudentLinkRow> {
    const insertRes = await dbPool.query<{ id: number }>(
      `INSERT INTO user_management.parent_student_link (parent_id, student_id, status)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [parentId, studentId, status]
    );
    const created = await this.findById(insertRes.rows[0].id);
    return created!;
  },

  // Cập nhật trạng thái duyệt/kích hoạt liên kết
  async updateStatus(linkId: number, status: boolean): Promise<IParentStudentLinkRow | null> {
    const res = await dbPool.query(
      `UPDATE user_management.parent_student_link
       SET status = $1
       WHERE id = $2
       RETURNING id`,
      [status, linkId]
    );
    if (res.rowCount === 0) return null;
    return this.findById(linkId);
  },

  // Xóa vĩnh viễn liên kết
  async deleteById(linkId: number): Promise<boolean> {
    const res = await dbPool.query(
      `DELETE FROM user_management.parent_student_link WHERE id = $1`,
      [linkId]
    );
    return (res.rowCount ?? 0) > 0;
  },

  // Tự động ghép cặp tất cả Phụ huynh (role_id = 4) & Học sinh (role_id = 3) trùng SĐT phụ huynh
  async autoLinkByParentPhone(): Promise<number> {
    const query = `
      INSERT INTO user_management.parent_student_link (parent_id, student_id, status)
      SELECT p.id, s.id, true
      FROM user_management.users p
      JOIN user_management.users s
        ON TRIM(p.phone_number) = TRIM(s.parent_phone)
      WHERE p.role_id = 4
        AND s.role_id = 3
        AND p.is_active = true
        AND s.is_active = true
        AND p.phone_number IS NOT NULL
        AND TRIM(p.phone_number) <> ''
        AND NOT EXISTS (
          SELECT 1
          FROM user_management.parent_student_link psl
          WHERE psl.parent_id = p.id AND psl.student_id = s.id
        )
    `;
    const res = await dbPool.query(query);
    return res.rowCount ?? 0;
  },
};