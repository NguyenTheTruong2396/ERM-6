import dbPool from '../../config/database';

const EXAM_SCHEMA = 'exam_management';
const SGK_SCHEMA = 'sgk_management';

// Chỉ lấy câu trắc nghiệm/đúng-sai có tối thiểu 2 lựa chọn và có ít nhất 1 đáp án đúng
const QUIZ_ELIGIBLE_QUESTION_CONDITION = `
  q.question_type IN ('MULTIPLE_CHOICE', 'TRUE_FALSE')
  AND (
    SELECT COUNT(*)
    FROM ${EXAM_SCHEMA}.question_options o_cnt
    WHERE o_cnt.question_id = q.id
  ) >= 2
  AND EXISTS (
    SELECT 1
    FROM ${EXAM_SCHEMA}.question_options o_cor
    WHERE o_cor.question_id = q.id
      AND o_cor.is_correct = TRUE
  )
`;

export interface IUnitProgressRow {
  unit_id: number;
  unit_number: number;
  unit_title: string;
  total_lessons: number;
  completed_lessons: number;
  question_count: number;
}

export interface IRawQuestionRow {
  question_id: number;
  parent_id: number | null;
  order_index: number;
  skill: string;
  difficulty: string;
  question_type: string;
  content: string;
  media_url: string | null;
  sample_audio_url: string | null;
  parent_content: string | null;
  parent_media_url: string | null;
  parent_sample_audio_url: string | null;
  explanation: string | null;
  options: {
    id: number;
    optionText: string;
    imageUrl: string | null;
    isCorrect: boolean;
    orderIndex: number;
  }[];
}

export const TestModel = {
  /** Lấy toàn bộ Unit thật trong DB kèm số bài học, tiến độ của userId và số câu hỏi đang có */
  async getUnitsProgressAndQuestionCount(userId: number): Promise<IUnitProgressRow[]> {
    const { rows } = await dbPool.query<IUnitProgressRow>(
      `SELECT
         u.id AS unit_id,
         u.unit_number,
         u.title AS unit_title,
         COALESCE(lesson_stats.total_lessons, 0)::int AS total_lessons,
         COALESCE(lesson_stats.completed_lessons, 0)::int AS completed_lessons,
         COALESCE(q_stats.question_count, 0)::int AS question_count
       FROM ${SGK_SCHEMA}.unit u
       LEFT JOIN LATERAL (
         SELECT
           COUNT(l.id)::int AS total_lessons,
           COUNT(l.id) FILTER (WHERE lh.is_completed = TRUE)::int AS completed_lessons
         FROM ${SGK_SCHEMA}.lessons l
         LEFT JOIN ${SGK_SCHEMA}.learning_history lh
           ON lh.lesson_id = l.id AND lh.student_id = $1
         WHERE l.unit_id = u.id
       ) lesson_stats ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(q.id)::int AS question_count
         FROM ${EXAM_SCHEMA}.question_bank q
         WHERE q.unit_id = u.id
           AND ${QUIZ_ELIGIBLE_QUESTION_CONDITION}
       ) q_stats ON TRUE
       WHERE u.unit_number BETWEEN 1 AND 12
         AND u.title NOT ILIKE 'Review%'

       ORDER BY u.unit_number ASC`,
      [userId],
    );
    return rows;
  },

  /** Lấy ngẫu nhiên N câu hỏi thật từ question_bank thuộc các unit_number */
  async getRandomQuestionsByUnitNumbers(
    unitNumbers: number[],
    limit: number,
  ): Promise<IRawQuestionRow[]> {
    const { rows } = await dbPool.query<IRawQuestionRow>(
      `WITH picked AS (
         SELECT
           q.id AS question_id,
           q.parent_id,
           q.order_index,
           q.skill,
           q.difficulty,
           q.question_type,
           q.content,
           q.media_url,
           q.sample_audio_url,
           parent.content AS parent_content,
           parent.media_url AS parent_media_url,
           parent.sample_audio_url AS parent_sample_audio_url,
           q.explanation
         FROM ${EXAM_SCHEMA}.question_bank q
         JOIN ${SGK_SCHEMA}.unit u ON u.id = q.unit_id
         LEFT JOIN ${EXAM_SCHEMA}.question_bank parent ON parent.id = q.parent_id
         WHERE u.unit_number = ANY($1::int[])
           AND ${QUIZ_ELIGIBLE_QUESTION_CONDITION}
         ORDER BY RANDOM()
         LIMIT $2
       )
       SELECT
         p.*,
         COALESCE(
           json_agg(
             json_build_object(
               'id', o.id,
               'optionText', o.option_text,
               'imageUrl', o.image_url,
               'isCorrect', o.is_correct,
               'orderIndex', o.order_index
             )
             ORDER BY o.order_index ASC, o.id ASC
           ) FILTER (WHERE o.id IS NOT NULL),
           '[]'::json
         ) AS options
       FROM picked p
       LEFT JOIN ${EXAM_SCHEMA}.question_options o ON o.question_id = p.question_id
       GROUP BY
         p.question_id, p.parent_id, p.order_index, p.skill, p.difficulty, p.question_type,
         p.content, p.media_url, p.sample_audio_url,
         p.parent_content, p.parent_media_url, p.parent_sample_audio_url, p.explanation`,
      [unitNumbers, limit],
    );

    // Shuffle standalone items & parent groups, while keeping child questions of the same parent_id together in order_index
    const buckets = new Map<string, IRawQuestionRow[]>();
    for (const row of rows) {
      const key = row.parent_id !== null ? `group_${row.parent_id}` : `single_${row.question_id}`;
      const list = buckets.get(key) || [];
      list.push(row);
      buckets.set(key, list);
    }

    const shuffledBuckets = Array.from(buckets.values()).sort(() => Math.random() - 0.5);
    const ordered: IRawQuestionRow[] = [];
    for (const group of shuffledBuckets) {
      group.sort((a, b) => a.order_index - b.order_index || a.question_id - b.question_id);
      ordered.push(...group);
    }
    return ordered;
  },

  /** Lưu đầu đề vào exam và câu hỏi vào exam_questions trong 1 Transaction */
  async createExamWithQuestions(params: {
    title: string;
    examType: string;
    unitId: number | null;
    durationMinutes: number;
    totalQuestions: number;
    passingScore: number;
    questionIds: number[];
    pointPerQuestion: number;
  }): Promise<number> {
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');

      const examRes = await client.query(
        `INSERT INTO ${EXAM_SCHEMA}.exam
           (title, exam_type, unit_id, duration_minutes, total_questions, passing_score, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         RETURNING id`,
        [
          params.title,
          params.examType,
          params.unitId,
          params.durationMinutes,
          params.totalQuestions,
          params.passingScore,
        ],
      );

      const examId: number = examRes.rows[0].id;

      for (let i = 0; i < params.questionIds.length; i++) {
        await client.query(
          `INSERT INTO ${EXAM_SCHEMA}.exam_questions
             (exam_id, question_id, order_number, point)
           VALUES ($1, $2, $3, $4)`,
          [examId, params.questionIds[i], i + 1, params.pointPerQuestion],
        );
      }

      await client.query('COMMIT');
      return examId;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  /** Truy vấn đầy đủ đề thi và câu hỏi theo order_number */
  async findExamWithQuestionsById(examId: number) {
    const examRes = await dbPool.query(
      `SELECT * FROM ${EXAM_SCHEMA}.exam WHERE id = $1 LIMIT 1`,
      [examId],
    );
    const exam = examRes.rows[0];
    if (!exam) return null;

    const questionsRes = await dbPool.query(
      `SELECT
         eq.order_number,
         eq.point::float AS point,
         q.id AS question_id,
         q.parent_id,
         q.order_index,
         q.skill,
         q.difficulty,
         q.question_type,
         q.content,
         q.media_url,
         q.sample_audio_url,
         parent.content AS parent_content,
         parent.media_url AS parent_media_url,
         parent.sample_audio_url AS parent_sample_audio_url,
         q.explanation,
         COALESCE(
           json_agg(
             json_build_object(
               'id', o.id,
               'optionText', o.option_text,
               'imageUrl', o.image_url,
               'isCorrect', o.is_correct,
               'orderIndex', o.order_index
             )
             ORDER BY o.order_index ASC, o.id ASC
           ) FILTER (WHERE o.id IS NOT NULL),
           '[]'::json
         ) AS options
       FROM ${EXAM_SCHEMA}.exam_questions eq
       JOIN ${EXAM_SCHEMA}.question_bank q ON q.id = eq.question_id
       LEFT JOIN ${EXAM_SCHEMA}.question_bank parent ON parent.id = q.parent_id
       LEFT JOIN ${EXAM_SCHEMA}.question_options o ON o.question_id = q.id
       WHERE eq.exam_id = $1
       GROUP BY
         eq.order_number, eq.point, q.id, q.parent_id, q.order_index, q.skill, q.difficulty,
         q.question_type, q.content, q.media_url, q.sample_audio_url,
         parent.content, parent.media_url, parent.sample_audio_url, q.explanation
       ORDER BY eq.order_number ASC`,
      [examId],
    );

    return {
      exam,
      questions: questionsRes.rows,
    };
  },

  /** Cập nhật trạng thái đóng/mở đề thi */
  async updateExamActiveStatus(examId: number, isActive: boolean): Promise<boolean> {
    const res = await dbPool.query(
      `UPDATE ${EXAM_SCHEMA}.exam SET is_active = $1 WHERE id = $2`,
      [isActive, examId],
    );
    return (res.rowCount || 0) > 0;
  },
};