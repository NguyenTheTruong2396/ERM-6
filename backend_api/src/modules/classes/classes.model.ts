import dbPool from '../../config/database';
import {
  ClassListQueryDTO,
  ClassStudentQueryDTO,
  IClassroomRow,
  IClassStudentRow,
  ITeacherSummaryRow,
} from './classes.dto';

const SCHEMA = 'user_management';

const CLASSROOM_SELECT = `
  SELECT
    c.id,
    c.name,
    c.grade,
    c.school_year,
    c.teacher_id,
    c.created_at,
    t.full_name AS teacher_name,
    t.email AS teacher_email,
    t.phone_number AS teacher_phone,
    t.avatar_url AS teacher_avatar,
    COALESCE(stu.student_count, 0)::int AS student_count
  FROM ${SCHEMA}.classroom c
  LEFT JOIN ${SCHEMA}.users t ON t.id = c.teacher_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS student_count
    FROM ${SCHEMA}.users s
    WHERE s.classroom_id = c.id
      AND s.role_id = 3
      AND s.is_active = TRUE
  ) stu ON TRUE
`;

export const ClassesModel = {
  async findAllWithFilter(
    query: Required<Pick<ClassListQueryDTO, 'page' | 'limit'>> & ClassListQueryDTO
  ): Promise<{ rows: IClassroomRow[]; total: number }> {
    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (query.search) {
      conditions.push(`(c.name ILIKE $${idx} OR t.full_name ILIKE $${idx})`);
      params.push(`%${query.search}%`);
      idx++;
    }

    if (query.schoolYear) {
      conditions.push(`c.school_year = $${idx++}`);
      params.push(query.schoolYear);
    }

    if (query.grade !== undefined) {
      conditions.push(`c.grade = $${idx++}`);
      params.push(query.grade);
    }

    if (query.teacherId !== undefined) {
      conditions.push(`c.teacher_id = $${idx++}`);
      params.push(query.teacherId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.limit;

    const countRes = await dbPool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM ${SCHEMA}.classroom c
       LEFT JOIN ${SCHEMA}.users t ON t.id = c.teacher_id
       ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total ?? 0;

    const dataRes = await dbPool.query<IClassroomRow>(
      `${CLASSROOM_SELECT}
       ${whereClause}
       ORDER BY c.school_year DESC, c.grade ASC, c.name ASC, c.id DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, query.limit, offset]
    );

    return { rows: dataRes.rows, total };
  },

  async findById(classId: number): Promise<IClassroomRow | null> {
    const res = await dbPool.query<IClassroomRow>(
      `${CLASSROOM_SELECT}
       WHERE c.id = $1
       LIMIT 1`,
      [classId]
    );
    return res.rows[0] ?? null;
  },

  async findByNameAndSchoolYear(
    name: string,
    schoolYear: string,
    excludeClassId?: number
  ): Promise<IClassroomRow | null> {
    if (excludeClassId) {
      const res = await dbPool.query<IClassroomRow>(
        `SELECT * FROM ${SCHEMA}.classroom
         WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
           AND TRIM(school_year) = TRIM($2)
           AND id <> $3
         LIMIT 1`,
        [name, schoolYear, excludeClassId]
      );
      return res.rows[0] ?? null;
    }

    const res = await dbPool.query<IClassroomRow>(
      `SELECT * FROM ${SCHEMA}.classroom
       WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
         AND TRIM(school_year) = TRIM($2)
       LIMIT 1`,
      [name, schoolYear]
    );
    return res.rows[0] ?? null;
  },

  async findStudentsByClassId(
    classId: number,
    query?: Required<Pick<ClassStudentQueryDTO, 'page' | 'limit'>> & ClassStudentQueryDTO
  ): Promise<{ rows: IClassStudentRow[]; total: number }> {
    const conditions: string[] = [`u.classroom_id = $1`, `u.role_id = 3`];
    const params: any[] = [classId];
    let idx = 2;

    if (query?.search) {
      conditions.push(`(u.full_name ILIKE $${idx} OR u.email ILIKE $${idx} OR u.phone_number ILIKE $${idx})`);
      params.push(`%${query.search}%`);
      idx++;
    }

    if (query?.isActive !== undefined) {
      conditions.push(`u.is_active = $${idx++}`);
      params.push(query.isActive);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const countRes = await dbPool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM ${SCHEMA}.users u ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total ?? 0;

    if (query) {
      const offset = (query.page - 1) * query.limit;
      const dataRes = await dbPool.query<IClassStudentRow>(
        `SELECT id, full_name, email, phone_number, parent_phone, avatar_url, dob, gender, is_active, classroom_id, created_at
         FROM ${SCHEMA}.users u
         ${whereClause}
         ORDER BY u.full_name ASC, u.id ASC
         LIMIT $${idx++} OFFSET $${idx++}`,
        [...params, query.limit, offset]
      );
      return { rows: dataRes.rows, total };
    }

    const dataRes = await dbPool.query<IClassStudentRow>(
      `SELECT id, full_name, email, phone_number, parent_phone, avatar_url, dob, gender, is_active, classroom_id, created_at
       FROM ${SCHEMA}.users u
       ${whereClause}
       ORDER BY u.full_name ASC, u.id ASC`,
      params
    );
    return { rows: dataRes.rows, total };
  },

  async findTeachersWithClassCount(): Promise<ITeacherSummaryRow[]> {
    const res = await dbPool.query<ITeacherSummaryRow>(
      `SELECT
         u.id,
         u.full_name,
         u.email,
         u.phone_number,
         u.avatar_url,
         u.is_active,
         COUNT(c.id)::int AS assigned_class_count
       FROM ${SCHEMA}.users u
       LEFT JOIN ${SCHEMA}.classroom c ON c.teacher_id = u.id
       WHERE u.role_id = 2 AND u.is_active = TRUE
       GROUP BY u.id, u.full_name, u.email, u.phone_number, u.avatar_url, u.is_active
       ORDER BY u.full_name ASC, u.id ASC`
    );
    return res.rows;
  },

  async findUsersByIds(ids: number[]): Promise<{ id: number; role_id: number; is_active: boolean }[]> {
    if (ids.length === 0) return [];
    const res = await dbPool.query<{ id: number; role_id: number; is_active: boolean }>(
      `SELECT id, role_id, is_active
       FROM ${SCHEMA}.users
       WHERE id = ANY($1::int[])`,
      [ids]
    );
    return res.rows;
  },

  async createClassroom(data: {
    name: string;
    grade: number;
    schoolYear: string;
    teacherId: number;
    studentIds?: number[];
  }): Promise<IClassroomRow> {
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');

      const insertRes = await client.query<{ id: number }>(
        `INSERT INTO ${SCHEMA}.classroom (name, grade, school_year, teacher_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [data.name, data.grade, data.schoolYear, data.teacherId]
      );

      const newClassId = insertRes.rows[0].id;

      if (data.studentIds && data.studentIds.length > 0) {
        await client.query(
          `UPDATE ${SCHEMA}.users
           SET classroom_id = $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = ANY($2::int[]) AND role_id = 3`,
          [newClassId, data.studentIds]
        );
      }

      await client.query('COMMIT');
      const created = await this.findById(newClassId);
      return created!;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async updateClassroom(
    classId: number,
    fields: {
      name?: string;
      grade?: number;
      school_year?: string;
      teacher_id?: number;
    }
  ): Promise<IClassroomRow | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (fields.name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(fields.name);
    }
    if (fields.grade !== undefined) {
      updates.push(`grade = $${paramIndex++}`);
      values.push(fields.grade);
    }
    if (fields.school_year !== undefined) {
      updates.push(`school_year = $${paramIndex++}`);
      values.push(fields.school_year);
    }
    if (fields.teacher_id !== undefined) {
      updates.push(`teacher_id = $${paramIndex++}`);
      values.push(fields.teacher_id);
    }

    if (updates.length === 0) {
      return this.findById(classId);
    }

    values.push(classId);

    const res = await dbPool.query<{ id: number }>(
      `UPDATE ${SCHEMA}.classroom
       SET ${updates.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING id`,
      values
    );

    if (res.rowCount === 0) return null;
    return this.findById(classId);
  },

  async addStudentsToClass(classId: number, studentIds: number[]): Promise<number> {
    if (studentIds.length === 0) return 0;
    const res = await dbPool.query(
      `UPDATE ${SCHEMA}.users
       SET classroom_id = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = ANY($2::int[]) AND role_id = 3`,
      [classId, studentIds]
    );
    return res.rowCount ?? 0;
  },

  async removeStudentFromClass(classId: number, studentId: number): Promise<boolean> {
    const res = await dbPool.query(
      `UPDATE ${SCHEMA}.users
       SET classroom_id = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND classroom_id = $2 AND role_id = 3`,
      [studentId, classId]
    );
    return (res.rowCount ?? 0) > 0;
  },

  async deleteById(classId: number): Promise<boolean> {
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');

      // Tách toàn bộ học sinh khỏi lớp trước khi xóa để tránh lỗi ràng buộc khóa ngoại
      await client.query(
        `UPDATE ${SCHEMA}.users
         SET classroom_id = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE classroom_id = $1`,
        [classId]
      );

      const res = await client.query(
        `DELETE FROM ${SCHEMA}.classroom WHERE id = $1`,
        [classId]
      );

      await client.query('COMMIT');
      return (res.rowCount ?? 0) > 0;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
};
