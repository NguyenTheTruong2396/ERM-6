import dbPool from '../../config/database';

const SCHEMA = 'sgk_management';

// ─── Database type definitions ───────────────────────────────────────────────

export interface IUnit {
  id: number;
  unit_number: number;
  title: string;
  description: string | null;
  banner_url: string | null;
  order_index: number;
}

export interface ILesson {
  id: number;
  unit_id: number;
  title: string;
  order_index: number;
  contents: any | null;
}

export interface ILearningHistory {
  id: number;
  student_id: number;
  lesson_id: number;
  is_completed: boolean;
  progress_percent: number;
  last_accessed_at: Date;
}

export interface IVocab {
  id: number;
  lesson_id: number;
  kc_id: number | null;
  word: string;
  part_of_speech: string;
  phonetic: string;
  meaning: string;
  audio_url: string | null;
  image_url: string | null;
  example_sentence: string | null;
}

export interface IGrammar {
  id: number;
  lesson_id: number;
  kc_id: number | null;
  title: string;
  rule_sumary: string | null;   // DB column name is "rule_sumary"
  formula: string;
  signals: string | null;
  example: string | null;
}

export interface IAnswerBook {
  id: number;
  lesson_id: number;
  ab_unit_id?: number;
  exercise_code: string;
  question_number: number;
  question_type: string;
  correct_answer: string;
  explanation: string;
}

// ─── Data queries ────────────────────────────────────────────────────────────

export const LessonProgramModel = {

  // ── Units ──────────────────────────────────────────────────────────────────

  /** Lấy toàn bộ Unit, kèm đếm bài học tổng & đã hoàn thành của 1 student */
  async findAllUnitsWithProgress(studentId: number): Promise<(IUnit & { total_lessons: number; completed_lessons: number })[]> {
    const { rows } = await dbPool.query(
      `SELECT
         u.*,
         COALESCE(cnt.total, 0)::int       AS total_lessons,
         COALESCE(cnt.completed, 0)::int    AS completed_lessons
       FROM ${SCHEMA}.unit u
       LEFT JOIN LATERAL (
         SELECT
           COUNT(*)::int                                       AS total,
           COUNT(*) FILTER (WHERE lh.is_completed = TRUE)::int AS completed
         FROM ${SCHEMA}.lessons l
         LEFT JOIN ${SCHEMA}.learning_history lh
           ON lh.lesson_id = l.id AND lh.student_id = $1
         WHERE l.unit_id = u.id
       ) cnt ON TRUE
       ORDER BY u.order_index ASC, u.unit_number ASC`,
      [studentId],
    );
    return rows;
  },

  // ── Lessons by Unit ────────────────────────────────────────────────────────

  /** Lấy danh sách bài học của 1 Unit, kèm tiến độ của student */
  async findLessonsByUnit(unitId: number, studentId: number): Promise<(ILesson & {
    progress_percent: number;
    is_completed: boolean;
  })[]> {
    const { rows } = await dbPool.query(
      `SELECT
         l.*,
         COALESCE(lh.progress_percent, 0)  AS progress_percent,
         COALESCE(lh.is_completed, FALSE)  AS is_completed
       FROM ${SCHEMA}.lessons l
       LEFT JOIN ${SCHEMA}.learning_history lh
         ON lh.lesson_id = l.id AND lh.student_id = $2
       WHERE l.unit_id = $1
       ORDER BY l.order_index ASC`,
      [unitId, studentId],
    );
    return rows;
  },

  // ── Lesson detail ──────────────────────────────────────────────────────────

  async findLessonById(lessonId: number): Promise<(ILesson & { unit_title: string }) | null> {
    const { rows } = await dbPool.query(
      `SELECT l.*, u.title AS unit_title
       FROM ${SCHEMA}.lessons l
       JOIN ${SCHEMA}.unit u ON u.id = l.unit_id
       WHERE l.id = $1
       LIMIT 1`,
      [lessonId],
    );
    return rows[0] || null;
  },

  async findVocabByLesson(lessonId: number): Promise<IVocab[]> {
    const { rows } = await dbPool.query(
      `SELECT * FROM ${SCHEMA}.vocab WHERE lesson_id = $1 ORDER BY id ASC`,
      [lessonId],
    );
    return rows;
  },

  async findGrammarByLesson(lessonId: number): Promise<IGrammar[]> {
    const { rows } = await dbPool.query(
      `SELECT * FROM ${SCHEMA}.grammar WHERE lesson_id = $1 ORDER BY id ASC`,
      [lessonId],
    );
    return rows;
  },

  async findGrammarByUnit(unitId: number): Promise<IGrammar[]> {
    const { rows } = await dbPool.query(
      `SELECT g.*
       FROM ${SCHEMA}.grammar g
       JOIN ${SCHEMA}.lessons l ON l.id = g.lesson_id
       WHERE l.unit_id = $1
       ORDER BY l.order_index ASC, g.id ASC`,
      [unitId],
    );
    return rows;
  },

  async findAnswerBookByLesson(lessonId: number): Promise<IAnswerBook[]> {
    const { rows } = await dbPool.query(
      `SELECT * FROM ${SCHEMA}.answer_book
       WHERE lesson_id = $1
       ORDER BY exercise_code ASC, question_number ASC`,
      [lessonId],
    );
    return rows;
  },

  async findAnswerBookByUnit(unitId: number): Promise<IAnswerBook[]> {
    const { rows } = await dbPool.query(
      `SELECT ab.*, l.unit_id AS ab_unit_id
       FROM ${SCHEMA}.answer_book ab
       JOIN ${SCHEMA}.lessons l ON l.id = ab.lesson_id
       WHERE l.unit_id = $1
       ORDER BY ab.id ASC`,
      [unitId],
    );
    return rows;
  },

  async findAllAnswerBook(): Promise<IAnswerBook[]> {
    const { rows } = await dbPool.query(
      `SELECT ab.*, l.unit_id AS ab_unit_id
       FROM ${SCHEMA}.answer_book ab
       LEFT JOIN ${SCHEMA}.lessons l ON l.id = ab.lesson_id
       ORDER BY ab.id ASC`,
    );
    return rows;
  },

  async findLearningHistory(studentId: number, lessonId: number): Promise<ILearningHistory | null> {
    const { rows } = await dbPool.query<ILearningHistory>(
      `SELECT * FROM ${SCHEMA}.learning_history
       WHERE student_id = $1 AND lesson_id = $2
       LIMIT 1`,
      [studentId, lessonId],
    );
    return rows[0] || null;
  },

  // ── Progress update (upsert) ───────────────────────────────────────────────

  /**
   * Tạo hoặc cập nhật tiến độ.
   * Dùng ON CONFLICT nếu đã có UNIQUE(student_id, lesson_id); nếu chưa, dùng logic check trước.
   */
  async upsertProgress(
    studentId: number,
    lessonId: number,
    progressPercent: number,
    isCompleted: boolean,
  ): Promise<ILearningHistory> {
    // Check existing
    const existing = await this.findLearningHistory(studentId, lessonId);

    if (existing) {
      const { rows } = await dbPool.query<ILearningHistory>(
        `UPDATE ${SCHEMA}.learning_history
         SET progress_percent = $1,
             is_completed     = $2,
             last_accessed_at = CURRENT_TIMESTAMP
         WHERE student_id = $3 AND lesson_id = $4
         RETURNING *`,
        [progressPercent, isCompleted, studentId, lessonId],
      );
      return rows[0];
    }

    const { rows } = await dbPool.query<ILearningHistory>(
      `INSERT INTO ${SCHEMA}.learning_history (student_id, lesson_id, progress_percent, is_completed)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [studentId, lessonId, progressPercent, isCompleted],
    );
    return rows[0];
  },
};
