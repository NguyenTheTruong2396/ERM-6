import dbPool from '../../config/database';
import {
  AnalyticsScope,
  KcMasteryQueryDTO,
  KnowledgeGapsQueryDTO,
  ScoreDistributionQueryDTO,
} from './analytics.dto';

const USER_SCHEMA = 'user_management';
const EXAM_SCHEMA = 'exam_management';
const SGK_SCHEMA = 'sgk_management';
const AI_SCHEMA = 'ai_management';
const SYS_SCHEMA = 'system_management';

// Chuẩn hóa mastery_score về thang 0..1 phòng trường hợp có dữ liệu lưu 0..100
const NORMALIZED_MASTERY_EXPR = `
  CASE
    WHEN r.mastery_score IS NULL THEN 0
    WHEN r.mastery_score > 1 THEN (r.mastery_score / 100.0)
    ELSE r.mastery_score
  END
`;

function buildStudentScopeWhere(
  scope: AnalyticsScope,
  startIdx = 1,
  studentAlias = 's',
  classAlias = 'c'
): { conditions: string[]; params: any[]; nextIdx: number } {
  const conditions: string[] = [
    `${studentAlias}.role_id = 3`,
    `${studentAlias}.is_active = TRUE`,
  ];
  const params: any[] = [];
  let idx = startIdx;

  if (scope.teacherId !== undefined) {
    conditions.push(`${classAlias}.teacher_id = $${idx++}`);
    params.push(scope.teacherId);
  }
  if (scope.classId !== undefined) {
    conditions.push(`${studentAlias}.classroom_id = $${idx++}`);
    params.push(scope.classId);
  }
  if (scope.schoolYear) {
    conditions.push(`${classAlias}.school_year = $${idx++}`);
    params.push(scope.schoolYear);
  }
  if (scope.studentId !== undefined) {
    conditions.push(`${studentAlias}.id = $${idx++}`);
    params.push(scope.studentId);
  }

  return { conditions, params, nextIdx: idx };
}

export const AnalyticsModel = {
  /** Lấy ngưỡng thành thạo kiến thức từ system_management.setting (mặc định 0.80) */
  async getMasteryThreshold(): Promise<number> {
    const res = await dbPool.query<{ mastery_threshold: string | number | null }>(
      `SELECT mastery_threshold
       FROM ${SYS_SCHEMA}.setting
       WHERE is_active = TRUE
       ORDER BY id ASC
       LIMIT 1`
    );
    const raw = res.rows[0]?.mastery_threshold;
    if (raw === null || raw === undefined) return 0.8;
    const num = Number(raw);
    if (Number.isNaN(num) || num <= 0) return 0.8;
    return num > 1 ? num / 100 : num;
  },

  /** Kiểm tra quyền liên kết Phụ huynh - Học sinh */
  async isParentLinkedToStudent(parentId: number, studentId: number): Promise<boolean> {
    const res = await dbPool.query(
      `SELECT 1 FROM ${USER_SCHEMA}.parent_student_link
       WHERE parent_id = $1 AND student_id = $2 AND status = TRUE
       LIMIT 1`,
      [parentId, studentId]
    );
    return (res.rowCount ?? 0) > 0;
  },

  /** Kiểm tra lớp học có thuộc giáo viên không */
  async getClassroomOwner(classId: number): Promise<{ id: number; name: string; teacher_id: number } | null> {
    const res = await dbPool.query<{ id: number; name: string; teacher_id: number }>(
      `SELECT id, name, teacher_id FROM ${USER_SCHEMA}.classroom WHERE id = $1 LIMIT 1`,
      [classId]
    );
    return res.rows[0] ?? null;
  },

  /** Lấy thống kê tổng quan theo từng lớp học trong phạm vi */
  async getClassSummaries(scope: AnalyticsScope) {
    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (scope.teacherId !== undefined) {
      conditions.push(`c.teacher_id = $${idx++}`);
      params.push(scope.teacherId);
    }
    if (scope.classId !== undefined) {
      conditions.push(`c.id = $${idx++}`);
      params.push(scope.classId);
    }
    if (scope.schoolYear) {
      conditions.push(`c.school_year = $${idx++}`);
      params.push(scope.schoolYear);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await dbPool.query(
      `WITH student_avg AS (
         SELECT
           u.id AS student_id,
           u.classroom_id,
           AVG(eh.score)::float AS avg_score,
           COUNT(eh.id)::int AS exam_count
         FROM ${USER_SCHEMA}.users u
         LEFT JOIN ${EXAM_SCHEMA}.exam_history eh ON eh.student_id = u.id
         WHERE u.role_id = 3 AND u.is_active = TRUE
         GROUP BY u.id, u.classroom_id
       ),
       class_unit AS (
         SELECT DISTINCT ON (u.classroom_id)
           u.classroom_id,
           CONCAT('Unit ', un.unit_number, ': ', un.title) AS unit_label
         FROM ${USER_SCHEMA}.users u
         JOIN ${SGK_SCHEMA}.learning_history lh ON lh.student_id = u.id
         JOIN ${SGK_SCHEMA}.lessons l ON l.id = lh.lesson_id
         JOIN ${SGK_SCHEMA}.unit un ON un.id = l.unit_id
         WHERE u.role_id = 3 AND u.is_active = TRUE AND u.classroom_id IS NOT NULL
         ORDER BY u.classroom_id, lh.last_accessed_at DESC NULLS LAST
       )
       SELECT
         c.id AS class_id,
         c.name AS class_name,
         c.grade,
         c.school_year,
         c.teacher_id,
         COALESCE(t.full_name, '') AS teacher_name,
         COUNT(sa.student_id)::int AS student_count,
         COUNT(sa.student_id) FILTER (WHERE sa.exam_count > 0)::int AS submitted_student_count,
         COALESCE(ROUND(AVG(sa.avg_score)::numeric, 2), 0)::float AS average_score,
         COUNT(sa.student_id) FILTER (WHERE sa.exam_count > 0 AND sa.avg_score >= 8.0)::int AS excellent_count,
         COUNT(sa.student_id) FILTER (WHERE sa.exam_count > 0 AND sa.avg_score >= 6.5 AND sa.avg_score < 8.0)::int AS good_count,
         COUNT(sa.student_id) FILTER (WHERE sa.exam_count > 0 AND sa.avg_score >= 5.0 AND sa.avg_score < 6.5)::int AS average_count,
         COUNT(sa.student_id) FILTER (WHERE sa.exam_count > 0 AND sa.avg_score < 5.0)::int AS weak_count,
         cu.unit_label AS current_unit
       FROM ${USER_SCHEMA}.classroom c
       LEFT JOIN ${USER_SCHEMA}.users t ON t.id = c.teacher_id
       LEFT JOIN student_avg sa ON sa.classroom_id = c.id
       LEFT JOIN class_unit cu ON cu.classroom_id = c.id
       ${whereClause}
       GROUP BY c.id, c.name, c.grade, c.school_year, c.teacher_id, t.full_name, cu.unit_label
       ORDER BY c.school_year DESC, c.grade ASC, c.name ASC`,
      params
    );

    return res.rows;
  },

  /** Lấy các chỉ số tổng hợp toàn phạm vi cho Dashboard Overview */
  async getOverviewMetrics(scope: AnalyticsScope, masteryThreshold: number, unitId?: number) {
    const { conditions, params, nextIdx } = buildStudentScopeWhere(scope, 1, 's', 'c');
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    let idx = nextIdx;
    const examFilters: string[] = [];
    const examParams = [...params];
    if (unitId !== undefined) {
      examFilters.push(`e.unit_id = $${idx++}`);
      examParams.push(unitId);
    }
    const examUnitClause = examFilters.length > 0 ? `AND ${examFilters.join(' AND ')}` : '';

    const [studentRes, examRes, masteryRes, unitProgressRes] = await Promise.all([
      dbPool.query<{ total_students: number }>(
        `SELECT COUNT(s.id)::int AS total_students
         FROM ${USER_SCHEMA}.users s
         LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
         ${whereClause}`,
        params
      ),
      dbPool.query<{
        total_exams_taken: number;
        submitted_students: number;
        average_score: number;
        passed_count: number;
      }>(
        `SELECT
           COUNT(eh.id)::int AS total_exams_taken,
           COUNT(DISTINCT eh.student_id)::int AS submitted_students,
           COALESCE(ROUND(AVG(eh.score)::numeric, 2), 0)::float AS average_score,
           COUNT(eh.id) FILTER (WHERE eh.score >= COALESCE(e.passing_score, 5.0))::int AS passed_count
         FROM ${EXAM_SCHEMA}.exam_history eh
         JOIN ${EXAM_SCHEMA}.exam e ON e.id = eh.exam_id
         JOIN ${USER_SCHEMA}.users s ON s.id = eh.student_id
         LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
         ${whereClause}
         ${examUnitClause}`,
        examParams
      ),
      dbPool.query<{ avg_mastery: number }>(
        `SELECT
           COALESCE(ROUND(AVG(${NORMALIZED_MASTERY_EXPR})::numeric, 4), 0)::float AS avg_mastery
         FROM ${AI_SCHEMA}.roadmap r
         JOIN ${USER_SCHEMA}.users s ON s.id = r.student_id
         LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
         ${whereClause}`,
        params
      ),
      dbPool.query<{
        unit_id: number;
        unit_number: number;
        unit_title: string;
        total_lessons: number;
        completed_students_count: number;
        total_completed_lessons: number;
      }>(
        `WITH scoped_students AS (
           SELECT s.id
           FROM ${USER_SCHEMA}.users s
           LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
           ${whereClause}
         ),
         unit_lesson_counts AS (
           SELECT unit_id, COUNT(*)::int AS total_lessons
           FROM ${SGK_SCHEMA}.lessons
           GROUP BY unit_id
         ),
         student_unit_done AS (
           SELECT
             l.unit_id,
             lh.student_id,
             COUNT(lh.id) FILTER (WHERE lh.is_completed = TRUE)::int AS done_cnt
           FROM ${SGK_SCHEMA}.learning_history lh
           JOIN ${SGK_SCHEMA}.lessons l ON l.id = lh.lesson_id
           JOIN scoped_students ss ON ss.id = lh.student_id
           GROUP BY l.unit_id, lh.student_id
         )
         SELECT
           u.id AS unit_id,
           u.unit_number,
           u.title AS unit_title,
           COALESCE(ulc.total_lessons, 0)::int AS total_lessons,
           COUNT(sud.student_id) FILTER (
             WHERE ulc.total_lessons > 0 AND sud.done_cnt >= ulc.total_lessons
           )::int AS completed_students_count,
           COALESCE(SUM(sud.done_cnt), 0)::int AS total_completed_lessons
         FROM ${SGK_SCHEMA}.unit u
         LEFT JOIN unit_lesson_counts ulc ON ulc.unit_id = u.id
         LEFT JOIN student_unit_done sud ON sud.unit_id = u.id
         WHERE u.unit_number IS NOT NULL
         GROUP BY u.id, u.unit_number, u.title, ulc.total_lessons
         ORDER BY u.order_index ASC, u.unit_number ASC`,
        params
      ),
    ]);

    return {
      masteryThreshold,
      totalStudents: studentRes.rows[0]?.total_students ?? 0,
      examStats: examRes.rows[0] ?? {
        total_exams_taken: 0,
        submitted_students: 0,
        average_score: 0,
        passed_count: 0,
      },
      avgMastery: masteryRes.rows[0]?.avg_mastery ?? 0,
      unitProgressRows: unitProgressRes.rows,
    };
  },

  /** Thống kê tỷ lệ nắm vững từng Knowledge Component (KC) trong phạm vi */
  async getKcMasteryStats(
    scope: AnalyticsScope,
    query: KcMasteryQueryDTO,
    masteryThreshold: number
  ) {
    const { conditions: studentConditions, params, nextIdx } = buildStudentScopeWhere(
      scope,
      1,
      's',
      'c'
    );
    const studentWhere = `WHERE ${studentConditions.join(' AND ')}`;

    let idx = nextIdx;
    const thresholdParamIdx = idx++;
    params.push(masteryThreshold);

    const kcConditions: string[] = [];
    if (query.unitId !== undefined) {
      kcConditions.push(`kc.unit_id = $${idx++}`);
      params.push(query.unitId);
    }
    if (query.category) {
      kcConditions.push(`LOWER(kc.category) = LOWER($${idx++})`);
      params.push(query.category.trim());
    }
    if (query.search) {
      kcConditions.push(`(kc.name ILIKE $${idx} OR kc.code ILIKE $${idx})`);
      params.push(`%${query.search.trim()}%`);
      idx++;
    }

    const kcWhereClause = kcConditions.length > 0 ? `WHERE ${kcConditions.join(' AND ')}` : '';

    const res = await dbPool.query(
      `WITH scoped_students AS (
         SELECT s.id
         FROM ${USER_SCHEMA}.users s
         LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
         ${studentWhere}
       ),
       scoped_roadmap AS (
         SELECT
           r.kc_id,
           r.student_id,
           r.status,
           ${NORMALIZED_MASTERY_EXPR} AS norm_score
         FROM ${AI_SCHEMA}.roadmap r
         JOIN scoped_students ss ON ss.id = r.student_id
       )
       SELECT
         kc.id AS kc_id,
         kc.code AS kc_code,
         kc.name AS kc_name,
         kc.category,
         kc.description,
         kc.unit_id,
         un.unit_number,
         un.title AS unit_title,
         COUNT(sr.student_id)::int AS tracked_students,
         COUNT(sr.student_id) FILTER (WHERE sr.norm_score >= $${thresholdParamIdx})::int AS mastered_students,
         COUNT(sr.student_id) FILTER (WHERE sr.norm_score < $${thresholdParamIdx})::int AS weak_students,
         COALESCE(ROUND(AVG(sr.norm_score)::numeric, 4), 0)::float AS avg_mastery_score,
         COUNT(sr.student_id) FILTER (WHERE sr.norm_score >= $${thresholdParamIdx})::int AS status_mastered,
         COUNT(sr.student_id) FILTER (WHERE sr.norm_score >= 0.5 AND sr.norm_score < $${thresholdParamIdx})::int AS status_in_progress,
         COUNT(sr.student_id) FILTER (WHERE sr.norm_score < 0.5)::int AS status_needs_review
       FROM ${AI_SCHEMA}.knowledge_components kc
       LEFT JOIN ${SGK_SCHEMA}.unit un ON un.id = kc.unit_id
       LEFT JOIN scoped_roadmap sr ON sr.kc_id = kc.id
       ${kcWhereClause}
       GROUP BY kc.id, kc.code, kc.name, kc.category, kc.description, kc.unit_id, un.unit_number, un.title
       ORDER BY un.unit_number ASC NULLS LAST, kc.id ASC`,
      params
    );

    return res.rows;
  },

  /** Lấy danh sách bài thi đã nộp để tính phân phối điểm số */
  async getScoreHistoryRows(scope: AnalyticsScope, query: ScoreDistributionQueryDTO) {
    const { conditions, params, nextIdx } = buildStudentScopeWhere(scope, 1, 's', 'c');
    let idx = nextIdx;

    if (query.examId !== undefined) {
      conditions.push(`eh.exam_id = $${idx++}`);
      params.push(query.examId);
    }
    if (query.unitId !== undefined) {
      conditions.push(`e.unit_id = $${idx++}`);
      params.push(query.unitId);
    }
    if (query.fromDate) {
      conditions.push(`eh.submitted_at >= $${idx++}::timestamptz`);
      params.push(query.fromDate);
    }
    if (query.toDate) {
      conditions.push(`eh.submitted_at <= $${idx++}::timestamptz`);
      params.push(query.toDate);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const res = await dbPool.query<{
      id: number;
      student_id: number;
      exam_id: number;
      exam_title: string;
      exam_type: string;
      passing_score: number;
      score: number;
      submitted_at: Date;
    }>(
      `SELECT
         eh.id,
         eh.student_id,
         eh.exam_id,
         e.title AS exam_title,
         e.exam_type,
         COALESCE(e.passing_score, 5.0)::float AS passing_score,
         eh.score::float AS score,
         eh.submitted_at
       FROM ${EXAM_SCHEMA}.exam_history eh
       JOIN ${EXAM_SCHEMA}.exam e ON e.id = eh.exam_id
       JOIN ${USER_SCHEMA}.users s ON s.id = eh.student_id
       LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
       ${whereClause}
       ORDER BY eh.submitted_at ASC`,
      params
    );

    return res.rows;
  },

  /** Lấy dữ liệu lỗ hổng kiến thức từ roadmap (kết hợp thông tin lớp & học sinh yếu) */
  async getKnowledgeGapRows(
    scope: AnalyticsScope,
    query: KnowledgeGapsQueryDTO,
    masteryThreshold: number
  ) {
    const { conditions: studentConditions, params, nextIdx } = buildStudentScopeWhere(
      scope,
      1,
      's',
      'c'
    );
    const studentWhere = `WHERE ${studentConditions.join(' AND ')}`;

    let idx = nextIdx;
    const thresholdParamIdx = idx++;
    params.push(masteryThreshold);

    const kcConditions: string[] = [];
    if (query.unitId !== undefined) {
      kcConditions.push(`kc.unit_id = $${idx++}`);
      params.push(query.unitId);
    }
    if (query.category) {
      kcConditions.push(`LOWER(kc.category) = LOWER($${idx++})`);
      params.push(query.category.trim());
    }
    if (query.search) {
      kcConditions.push(`(kc.name ILIKE $${idx} OR kc.code ILIKE $${idx})`);
      params.push(`%${query.search.trim()}%`);
      idx++;
    }

    const kcWhereClause = kcConditions.length > 0 ? `WHERE ${kcConditions.join(' AND ')}` : '';

    const res = await dbPool.query(
      `WITH scoped_students AS (
         SELECT
           s.id,
           s.full_name,
           s.classroom_id,
           c.name AS class_name
         FROM ${USER_SCHEMA}.users s
         LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
         ${studentWhere}
       ),
       total_scope AS (
         SELECT COUNT(*)::int AS total_students FROM scoped_students
       ),
       gap_records AS (
         SELECT
           r.kc_id,
           ss.id AS student_id,
           ss.full_name,
           ss.classroom_id,
           ss.class_name,
           ${NORMALIZED_MASTERY_EXPR} AS norm_score
         FROM ${AI_SCHEMA}.roadmap r
         JOIN scoped_students ss ON ss.id = r.student_id
       )
       SELECT
         kc.id AS kc_id,
         kc.code AS kc_code,
         kc.name AS kc_name,
         kc.category,
         kc.unit_id,
         un.unit_number,
         un.title AS unit_title,
         ts.total_students,
         COUNT(gr.student_id)::int AS tracked_students,
         COUNT(gr.student_id) FILTER (WHERE gr.norm_score < $${thresholdParamIdx})::int AS affected_student_count,
         COALESCE(ROUND(AVG(gr.norm_score)::numeric, 4), 0)::float AS avg_mastery_score,
         COALESCE(
           json_agg(
             json_build_object(
               'studentId', gr.student_id,
               'fullName', gr.full_name,
               'classId', gr.classroom_id,
               'className', gr.class_name,
               'masteryScore', ROUND(gr.norm_score::numeric, 4),
               'masteryPercent', ROUND((gr.norm_score * 100)::numeric, 1)
             )
             ORDER BY gr.norm_score ASC, gr.full_name ASC
           ) FILTER (WHERE gr.norm_score < $${thresholdParamIdx}),
           '[]'::json
         ) AS affected_students
       FROM ${AI_SCHEMA}.knowledge_components kc
       CROSS JOIN total_scope ts
       LEFT JOIN ${SGK_SCHEMA}.unit un ON un.id = kc.unit_id
       LEFT JOIN gap_records gr ON gr.kc_id = kc.id
       ${kcWhereClause}
       GROUP BY kc.id, kc.code, kc.name, kc.category, kc.unit_id, un.unit_number, un.title, ts.total_students
       HAVING COUNT(gr.student_id) FILTER (WHERE gr.norm_score < $${thresholdParamIdx}) > 0
       ORDER BY affected_student_count DESC, avg_mastery_score ASC`,
      params
    );

    return res.rows;
  },

  /** Lấy toàn bộ dữ liệu phân tích chi tiết cho 1 học sinh */
  async getStudentAnalyticsData(studentId: number) {
    const [studentRes, examSummaryRes, recentExamsRes, lessonStatsRes, unitProgressRes, kcRowsRes] =
      await Promise.all([
        dbPool.query(
          `SELECT
             s.id,
             s.full_name,
             s.email,
             s.role_id,
             s.classroom_id,
             c.name AS classroom_name,
             c.school_year,
             c.teacher_id
           FROM ${USER_SCHEMA}.users s
           LEFT JOIN ${USER_SCHEMA}.classroom c ON c.id = s.classroom_id
           WHERE s.id = $1
           LIMIT 1`,
          [studentId]
        ),
        dbPool.query(
          `SELECT
             COUNT(*)::int AS total_exams_taken,
             COALESCE(ROUND(AVG(score)::numeric, 2), 0)::float AS average_score,
             COALESCE(MAX(score)::float, 0) AS highest_score
           FROM ${EXAM_SCHEMA}.exam_history
           WHERE student_id = $1`,
          [studentId]
        ),
        dbPool.query(
          `SELECT
             eh.id AS exam_history_id,
             eh.exam_id,
             e.title AS exam_title,
             e.exam_type,
             eh.score::float AS score,
             COALESCE(eh.total_correct, 0)::int AS total_correct,
             COALESCE(eh.total_wrong, 0)::int AS total_wrong,
             eh.time_spent_seconds::int AS time_spent_seconds,
             eh.submitted_at
           FROM ${EXAM_SCHEMA}.exam_history eh
           JOIN ${EXAM_SCHEMA}.exam e ON e.id = eh.exam_id
           WHERE eh.student_id = $1
           ORDER BY eh.submitted_at DESC
           LIMIT 10`,
          [studentId]
        ),
        dbPool.query(
          `SELECT
             (SELECT COUNT(*)::int FROM ${SGK_SCHEMA}.lessons) AS total_lessons,
             (SELECT COUNT(*)::int FROM ${SGK_SCHEMA}.learning_history WHERE student_id = $1 AND is_completed = TRUE) AS completed_lessons`,
          [studentId]
        ),
        dbPool.query(
          `SELECT
             u.id AS unit_id,
             u.unit_number,
             u.title AS unit_title,
             COUNT(l.id)::int AS total_lessons,
             COUNT(lh.lesson_id) FILTER (WHERE lh.is_completed = TRUE)::int AS completed_lessons
           FROM ${SGK_SCHEMA}.unit u
           LEFT JOIN ${SGK_SCHEMA}.lessons l ON l.unit_id = u.id
           LEFT JOIN ${SGK_SCHEMA}.learning_history lh
             ON lh.lesson_id = l.id AND lh.student_id = $1
           WHERE u.unit_number BETWEEN 1 AND 12
             AND u.title NOT ILIKE 'Review%'
           GROUP BY u.id, u.unit_number, u.title, u.order_index
           ORDER BY u.unit_number ASC, u.order_index ASC`,
          [studentId]
        ),
        dbPool.query(
          `SELECT
             kc.id AS kc_id,
             kc.code AS kc_code,
             kc.name AS kc_name,
             kc.category,
             kc.unit_id,
             un.unit_number,
             un.title AS unit_title,
             ${NORMALIZED_MASTERY_EXPR} AS mastery_score,
             COALESCE(r.priority_level, 0)::int AS priority_level,
             r.status,
             r.updated_at
           FROM ${AI_SCHEMA}.roadmap r
           JOIN ${AI_SCHEMA}.knowledge_components kc ON kc.id = r.kc_id
           LEFT JOIN ${SGK_SCHEMA}.unit un ON un.id = kc.unit_id
           WHERE r.student_id = $1
           ORDER BY ${NORMALIZED_MASTERY_EXPR} ASC, un.unit_number ASC NULLS LAST`,
          [studentId]
        ),
      ]);

    return {
      student: studentRes.rows[0] ?? null,
      examSummary: examSummaryRes.rows[0] ?? {
        total_exams_taken: 0,
        average_score: 0,
        highest_score: 0,
      },
      recentExams: recentExamsRes.rows,
      lessonStats: lessonStatsRes.rows[0] ?? { total_lessons: 0, completed_lessons: 0 },
      unitProgressRows: unitProgressRes.rows,
      kcRows: kcRowsRes.rows,
    };
  },
};
