import dbPool from '../../config/database';
import {
  CreateQuestionDto,
  GetQuestionsQueryDto,
  UpdateQuestionDto,
} from './question.dto';

const SCHEMA = 'exam_management';

export interface IQuestionRow {
  id: number;
  unit_id: number | null;
  kc_id: number | null;
  skill: string;
  difficulty: string;
  question_type: string;
  content: string;
  media_url: string | null;
  sample_audio_url: string | null;
  explanation: string | null;
  options: {
    id: number;
    questionId: number;
    optionText: string;
    imageUrl: string | null;
    isCorrect: boolean;
    orderIndex: number;
  }[];
}

export const QuestionModel = {
  /** Lấy danh sách câu hỏi kèm đáp án (hỗ trợ phân trang & lọc) */
  async findAllWithOptions(query: GetQuestionsQueryDto): Promise<{
    items: IQuestionRow[];
    total: number;
  }> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];

    if (query.unitId) {
      params.push(query.unitId);
      conditions.push(`q.unit_id = $${params.length}`);
    }
    if (query.kcId) {
      params.push(query.kcId);
      conditions.push(`q.kc_id = $${params.length}`);
    }
    if (query.skill) {
      params.push(query.skill);
      conditions.push(`q.skill = $${params.length}`);
    }
    if (query.difficulty) {
      params.push(query.difficulty);
      conditions.push(`q.difficulty = $${params.length}`);
    }
    if (query.keyword) {
      params.push(`%${query.keyword.trim()}%`);
      conditions.push(`q.content ILIKE $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Đếm tổng số bản ghi
    const countRes = await dbPool.query(
      `SELECT COUNT(*)::int AS total FROM ${SCHEMA}.question_bank q ${whereClause}`,
      params,
    );
    const total = countRes.rows[0]?.total || 0;

    // Lấy dữ liệu câu hỏi + gom nhóm options bằng json_agg
    const dataParams = [...params, limit, offset];
    const { rows } = await dbPool.query<IQuestionRow>(
      `SELECT
         q.*,
         COALESCE(
           json_agg(
             json_build_object(
               'id', o.id,
               'questionId', o.question_id,
               'optionText', o.option_text,
               'imageUrl', o.image_url,
               'isCorrect', o.is_correct,
               'orderIndex', o.order_index
             )
             ORDER BY o.order_index ASC, o.id ASC
           ) FILTER (WHERE o.id IS NOT NULL),
           '[]'::json
         ) AS options
       FROM ${SCHEMA}.question_bank q
       LEFT JOIN ${SCHEMA}.question_options o ON o.question_id = q.id
       ${whereClause}
       GROUP BY q.id
       ORDER BY q.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return { items: rows, total };
  },

  /** Lấy chi tiết 1 câu hỏi kèm đáp án */
  async findByIdWithOptions(id: number): Promise<IQuestionRow | null> {
    const { rows } = await dbPool.query<IQuestionRow>(
      `SELECT
         q.*,
         COALESCE(
           json_agg(
             json_build_object(
               'id', o.id,
               'questionId', o.question_id,
               'optionText', o.option_text,
               'imageUrl', o.image_url,
               'isCorrect', o.is_correct,
               'orderIndex', o.order_index
             )
             ORDER BY o.order_index ASC, o.id ASC
           ) FILTER (WHERE o.id IS NOT NULL),
           '[]'::json
         ) AS options
       FROM ${SCHEMA}.question_bank q
       LEFT JOIN ${SCHEMA}.question_options o ON o.question_id = q.id
       WHERE q.id = $1
       GROUP BY q.id
       LIMIT 1`,
      [id],
    );
    return rows[0] || null;
  },

  /** Lấy danh sách Unit và Knowledge Components phục vụ form nhập liệu Admin */
  async findMetadata() {
    const [unitsRes, kcRes] = await Promise.all([
      dbPool.query(
        `SELECT id, unit_number, title FROM sgk_management.unit ORDER BY unit_number ASC`,
      ),
      dbPool.query(
        `SELECT id, unit_id, code, name, category FROM ai_management.knowledge_components ORDER BY id ASC`,
      ),
    ]);
    return {
      units: unitsRes.rows,
      knowledgeComponents: kcRes.rows,
    };
  },

  /** Thêm câu hỏi và danh sách đáp án trong 1 Transaction */
  async createWithOptions(data: CreateQuestionDto): Promise<IQuestionRow> {
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');

      const questionRes = await client.query(
        `INSERT INTO ${SCHEMA}.question_bank
           (unit_id, kc_id, skill, difficulty, question_type, content, media_url, sample_audio_url, explanation)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          data.unitId ?? null,
          data.kcId ?? null,
          data.skill,
          data.difficulty,
          data.questionType,
          data.content,
          data.mediaUrl ?? null,
          data.sampleAudioUrl ?? null,
          data.explanation ?? null,
        ],
      );

      const newQuestionId: number = questionRes.rows[0].id;

      for (let i = 0; i < data.options.length; i++) {
        const opt = data.options[i];
        await client.query(
          `INSERT INTO ${SCHEMA}.question_options
             (question_id, option_text, image_url, is_correct, order_index)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            newQuestionId,
            opt.optionText,
            opt.imageUrl ?? null,
            Boolean(opt.isCorrect),
            opt.orderIndex ?? i + 1,
          ],
        );
      }

      await client.query('COMMIT');
      const created = await this.findByIdWithOptions(newQuestionId);
      return created!;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  /** Cập nhật câu hỏi và thay thế danh sách đáp án trong 1 Transaction */
  async updateWithOptions(id: number, data: UpdateQuestionDto): Promise<IQuestionRow | null> {
    const client = await dbPool.connect();
    try {
      await client.query('BEGIN');

      const updateRes = await client.query(
        `UPDATE ${SCHEMA}.question_bank
         SET unit_id          = $1,
             kc_id            = $2,
             skill            = $3,
             difficulty       = $4,
             question_type    = $5,
             content          = $6,
             media_url        = $7,
             sample_audio_url = $8,
             explanation      = $9
         WHERE id = $10
         RETURNING id`,
        [
          data.unitId ?? null,
          data.kcId ?? null,
          data.skill,
          data.difficulty,
          data.questionType,
          data.content,
          data.mediaUrl ?? null,
          data.sampleAudioUrl ?? null,
          data.explanation ?? null,
          id,
        ],
      );

      if (updateRes.rowCount === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      // Xóa options cũ và chèn lại options mới
      await client.query(
        `DELETE FROM ${SCHEMA}.question_options WHERE question_id = $1`,
        [id],
      );

      for (let i = 0; i < data.options.length; i++) {
        const opt = data.options[i];
        await client.query(
          `INSERT INTO ${SCHEMA}.question_options
             (question_id, option_text, image_url, is_correct, order_index)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            id,
            opt.optionText,
            opt.imageUrl ?? null,
            Boolean(opt.isCorrect),
            opt.orderIndex ?? i + 1,
          ],
        );
      }

      await client.query('COMMIT');
      return await this.findByIdWithOptions(id);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  /** Xóa câu hỏi (tự động xóa options nhờ ON DELETE CASCADE) */
  async deleteById(id: number): Promise<boolean> {
    const res = await dbPool.query(
      `DELETE FROM ${SCHEMA}.question_bank WHERE id = $1`,
      [id],
    );
    return (res.rowCount || 0) > 0;
  },
};