import dbPool from '../../config/database';
import {
  GradedQuestionDetailDto,
  RoadmapRecommendationItemDto,
} from './submission.dto';

const EXAM_SCHEMA = 'exam_management';
const AI_SCHEMA = 'ai_management';

export interface IExamQuestionForGrading {
  order_number: number;
  point: number;
  question_id: number;
  unit_id: number | null;
  kc_id: number | null;
  kc_code: string | null;
  kc_name: string | null;
  skill: string;
  difficulty: string;
  question_type: string;
  content: string;
  sample_audio_url: string | null;
  explanation: string | null;
  options: {
    id: number;
    optionText: string;
    isCorrect: boolean;
  }[];
}

export const SubmissionModel = {
  /** Lấy thông tin đề thi + câu hỏi + kc_id + đáp án đúng để chấm điểm */
  async getExamWithQuestionsForGrading(examId: number) {
    const examRes = await dbPool.query(
      `SELECT * FROM ${EXAM_SCHEMA}.exam WHERE id = $1 LIMIT 1`,
      [examId],
    );
    const exam = examRes.rows[0];
    if (!exam) return null;

    const questionsRes = await dbPool.query<IExamQuestionForGrading>(
      `SELECT
         eq.order_number,
         eq.point::float AS point,
         q.id AS question_id,
         q.unit_id,
         q.kc_id,
         kc.code AS kc_code,
         kc.name AS kc_name,
         q.skill,
         q.difficulty,
         q.question_type,
         q.content,
         q.sample_audio_url,
         q.explanation,
         COALESCE(
           json_agg(
             json_build_object(
               'id', o.id,
               'optionText', o.option_text,
               'isCorrect', o.is_correct
             )
             ORDER BY o.order_index ASC, o.id ASC
           ) FILTER (WHERE o.id IS NOT NULL),
           '[]'::json
         ) AS options
       FROM ${EXAM_SCHEMA}.exam_questions eq
       JOIN ${EXAM_SCHEMA}.question_bank q ON q.id = eq.question_id
       LEFT JOIN ${AI_SCHEMA}.knowledge_components kc ON kc.id = q.kc_id
       LEFT JOIN ${EXAM_SCHEMA}.question_options o ON o.question_id = q.id
       WHERE eq.exam_id = $1
       GROUP BY
         eq.order_number, eq.point, q.id, q.unit_id, q.kc_id,
         kc.code, kc.name, q.skill, q.difficulty, q.question_type,
         q.content, q.sample_audio_url, q.explanation
       ORDER BY eq.order_number ASC`,
      [examId],
    );

    return {
      exam,
      questions: questionsRes.rows,
    };
  },

  /** Lưu kết quả chấm bài vào exam_management.exam_history */
  async insertExamHistory(params: {
    studentId: number;
    examId: number;
    score: number;
    timeSpentSeconds: number;
    totalCorrect: number;
    totalWrong: number;
    details: GradedQuestionDetailDto[];
  }) {
    const { rows } = await dbPool.query(
      `INSERT INTO ${EXAM_SCHEMA}.exam_history
         (student_id, exam_id, score, time_spent_seconds, total_correct, total_wrong, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
       RETURNING *`,
      [
        params.studentId,
        params.examId,
        params.score,
        params.timeSpentSeconds,
        params.totalCorrect,
        params.totalWrong,
        JSON.stringify(params.details),
      ],
    );
    return rows[0];
  },

  /** UPSERT lộ trình học tập vào ai_management.roadmap theo UNIQUE (student_id, kc_id) */
  async upsertRoadmapItem(params: {
    studentId: number;
    kcId: number;
    priorityLevel: number;
    masteryScore: number;
    status: string;
    recommendationPlaylist: RoadmapRecommendationItemDto[];
  }) {
    const { rows } = await dbPool.query(
      `INSERT INTO ${AI_SCHEMA}.roadmap
         (student_id, kc_id, priority_level, mastery_score, status, recommendation_playlist)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (student_id, kc_id)
       DO UPDATE SET
         priority_level          = EXCLUDED.priority_level,
         mastery_score           = EXCLUDED.mastery_score,
         status                  = EXCLUDED.status,
         recommendation_playlist = EXCLUDED.recommendation_playlist,
         updated_at              = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        params.studentId,
        params.kcId,
        params.priorityLevel,
        params.masteryScore,
        params.status,
        JSON.stringify(params.recommendationPlaylist),
      ],
    );
    return rows[0];
  },

  /** Lấy danh sách lịch sử nộp bài của học sinh */
  async findHistoryByStudent(studentId: number) {
    const { rows } = await dbPool.query(
      `SELECT
         eh.id AS history_id,
         eh.exam_id,
         e.title,
         e.exam_type,
         eh.score::float AS score,
         eh.total_correct,
         eh.total_wrong,
         eh.time_spent_seconds,
         eh.submitted_at
       FROM ${EXAM_SCHEMA}.exam_history eh
       JOIN ${EXAM_SCHEMA}.exam e ON e.id = eh.exam_id
       WHERE eh.student_id = $1
       ORDER BY eh.submitted_at DESC`,
      [studentId],
    );
    return rows;
  },

  /** Lấy chi tiết 1 lần nộp bài */
  async findHistoryDetail(historyId: number, studentId: number) {
    const { rows } = await dbPool.query(
      `SELECT
         eh.*,
         eh.score::float AS score_num,
         e.title,
         e.total_questions,
         e.passing_score::float AS passing_score_num
       FROM ${EXAM_SCHEMA}.exam_history eh
       JOIN ${EXAM_SCHEMA}.exam e ON e.id = eh.exam_id
       WHERE eh.id = $1 AND eh.student_id = $2
       LIMIT 1`,
      [historyId, studentId],
    );
    return rows[0] || null;
  },
};