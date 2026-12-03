import dbPool from '../../config/database';
import {
  RoadmapPlaylistItemDto,
  RoadmapStatus,
  StaffRoadmapFilterQueryDto,
} from './roadmap.dto';

const AI_SCHEMA = 'ai_management';
const USER_SCHEMA = 'user_management';

export const RoadmapModel = {
  /** 1. Lấy danh sách lộ trình của 1 học sinh */
  async findByStudentId(studentId: number) {
    const { rows } = await dbPool.query(
      `SELECT
         r.id,
         r.student_id,
         r.kc_id,
         r.priority_level,
         r.mastery_score::float AS mastery_score,
         r.status,
         r.recommendation_playlist,
         r.created_at,
         r.updated_at,
         kc.code AS kc_code,
         kc.name AS kc_name,
         kc.category AS kc_category,
         kc.unit_id
       FROM ${AI_SCHEMA}.roadmap r
       JOIN ${AI_SCHEMA}.knowledge_components kc ON kc.id = r.kc_id
       WHERE r.student_id = $1
       ORDER BY
         CASE WHEN r.status = 'IN_PROGRESS' THEN 0 ELSE 1 END ASC,
         r.priority_level ASC,
         r.mastery_score ASC`,
      [studentId],
    );
    return rows;
  },

  /** 2. Thống kê tổng hợp lộ trình cá nhân */
  async getSummaryByStudentId(studentId: number) {
    const { rows } = await dbPool.query(
      `SELECT
         COUNT(*)::int AS total_items,
         COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int AS in_progress_count,
         COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed_count,
         COUNT(*) FILTER (WHERE priority_level = 1 AND status = 'IN_PROGRESS')::int AS high_priority_count,
         COALESCE(ROUND(AVG(mastery_score), 2), 0)::float AS average_mastery_score
       FROM ${AI_SCHEMA}.roadmap
       WHERE student_id = $1`,
      [studentId],
    );
    return rows[0];
  },

  /** 3. Lấy chi tiết 1 mục lộ trình của học sinh (ràng buộc đúng student_id) */
  async findDetailByIdAndStudent(roadmapId: number, studentId: number) {
    const { rows } = await dbPool.query(
      `SELECT
         r.id,
         r.student_id,
         r.kc_id,
         r.priority_level,
         r.mastery_score::float AS mastery_score,
         r.status,
         r.recommendation_playlist,
         r.created_at,
         r.updated_at,
         kc.code AS kc_code,
         kc.name AS kc_name,
         kc.category AS kc_category,
         kc.unit_id
       FROM ${AI_SCHEMA}.roadmap r
       JOIN ${AI_SCHEMA}.knowledge_components kc ON kc.id = r.kc_id
       WHERE r.id = $1 AND r.student_id = $2
       LIMIT 1`,
      [roadmapId, studentId],
    );
    return rows[0] || null;
  },

  /** 4. Học sinh cập nhật trạng thái hoàn thành mục lộ trình */
  async updateStatusByStudent(
    roadmapId: number,
    studentId: number,
    status: RoadmapStatus,
  ) {
    const { rows } = await dbPool.query(
      `UPDATE ${AI_SCHEMA}.roadmap
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND student_id = $3
       RETURNING *`,
      [status, roadmapId, studentId],
    );
    return rows[0] || null;
  },

  /** 5. Admin / Teacher lấy danh sách lộ trình có lọc & phân trang */
  async findAllForStaff(filter: StaffRoadmapFilterQueryDto) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filter.studentId) {
      params.push(filter.studentId);
      conditions.push(`r.student_id = $${params.length}`);
    }
    if (filter.kcId) {
      params.push(filter.kcId);
      conditions.push(`r.kc_id = $${params.length}`);
    }
    if (filter.status) {
      params.push(filter.status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (filter.priorityLevel) {
      params.push(filter.priorityLevel);
      conditions.push(`r.priority_level = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 20));
    const offset = (page - 1) * limit;

    const countRes = await dbPool.query(
      `SELECT COUNT(*)::int AS total
       FROM ${AI_SCHEMA}.roadmap r
       ${whereClause}`,
      params,
    );
    const total: number = countRes.rows[0]?.total || 0;

    params.push(limit, offset);
    const dataRes = await dbPool.query(
      `SELECT
         r.id,
         r.student_id,
         r.kc_id,
         r.priority_level,
         r.mastery_score::float AS mastery_score,
         r.status,
         r.recommendation_playlist,
         r.created_at,
         r.updated_at,
         kc.code AS kc_code,
         kc.name AS kc_name,
         kc.category AS kc_category,
         kc.unit_id,
         u.full_name AS student_full_name,
         u.email AS student_email
       FROM ${AI_SCHEMA}.roadmap r
       JOIN ${AI_SCHEMA}.knowledge_components kc ON kc.id = r.kc_id
       LEFT JOIN ${USER_SCHEMA}.users u ON u.id = r.student_id
       ${whereClause}
       ORDER BY r.updated_at DESC, r.priority_level ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );

    return {
      rows: dataRes.rows,
      total,
      page,
      limit,
    };
  },

  /** 6. Admin / Teacher xem chi tiết 1 mục lộ trình bất kỳ */
  async findDetailForStaff(roadmapId: number) {
    const { rows } = await dbPool.query(
      `SELECT
         r.id,
         r.student_id,
         r.kc_id,
         r.priority_level,
         r.mastery_score::float AS mastery_score,
         r.status,
         r.recommendation_playlist,
         r.created_at,
         r.updated_at,
         kc.code AS kc_code,
         kc.name AS kc_name,
         kc.category AS kc_category,
         kc.unit_id,
         u.full_name AS student_full_name,
         u.email AS student_email
       FROM ${AI_SCHEMA}.roadmap r
       JOIN ${AI_SCHEMA}.knowledge_components kc ON kc.id = r.kc_id
       LEFT JOIN ${USER_SCHEMA}.users u ON u.id = r.student_id
       WHERE r.id = $1
       LIMIT 1`,
      [roadmapId],
    );
    return rows[0] || null;
  },

  /** 7. Admin / Teacher điều chỉnh priority_level, status hoặc recommendation_playlist */
  async updateByStaff(
    roadmapId: number,
    data: {
      priorityLevel?: number;
      status?: RoadmapStatus;
      recommendationPlaylist?: RoadmapPlaylistItemDto[];
    },
  ) {
    const setClauses: string[] = [];
    const params: any[] = [];

    if (data.priorityLevel !== undefined) {
      params.push(data.priorityLevel);
      setClauses.push(`priority_level = $${params.length}`);
    }
    if (data.status !== undefined) {
      params.push(data.status);
      setClauses.push(`status = $${params.length}`);
    }
    if (data.recommendationPlaylist !== undefined) {
      params.push(JSON.stringify(data.recommendationPlaylist));
      setClauses.push(`recommendation_playlist = $${params.length}::jsonb`);
    }

    if (setClauses.length === 0) {
      return null;
    }

    setClauses.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(roadmapId);

    const { rows } = await dbPool.query(
      `UPDATE ${AI_SCHEMA}.roadmap
       SET ${setClauses.join(', ')}
       WHERE id = $${params.length}
       RETURNING *`,
      params,
    );
    return rows[0] || null;
  },
};