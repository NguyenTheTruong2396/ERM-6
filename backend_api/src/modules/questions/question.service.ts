import { QuestionModel, IQuestionRow } from './question.model';
import {
  CreateQuestionDto,
  GetQuestionsQueryDto,
  QuestionResponseDto,
  UpdateQuestionDto,
} from './question.dto';

function mapQuestionRow(row: IQuestionRow): QuestionResponseDto {
  return {
    id: row.id,
    unitId: row.unit_id,
    kcId: row.kc_id,
    skill: row.skill,
    difficulty: row.difficulty,
    questionType: row.question_type,
    content: row.content,
    mediaUrl: row.media_url,
    sampleAudioUrl: row.sample_audio_url,
    explanation: row.explanation,
    options: row.options || [],
  };
}

export const QuestionService = {
  async getAllQuestions(query: GetQuestionsQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const { items, total } = await QuestionModel.findAllWithOptions({ ...query, page, limit });

    return {
      items: items.map(mapQuestionRow),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async getQuestionById(id: number): Promise<QuestionResponseDto> {
    const row = await QuestionModel.findByIdWithOptions(id);
    if (!row) {
      throw new Error('QUESTION_NOT_FOUND');
    }
    return mapQuestionRow(row);
  },

  async getMetadata() {
    return QuestionModel.findMetadata();
  },

  async createQuestion(data: CreateQuestionDto): Promise<QuestionResponseDto> {
    const created = await QuestionModel.createWithOptions(data);
    return mapQuestionRow(created);
  },

  async updateQuestion(id: number, data: UpdateQuestionDto): Promise<QuestionResponseDto> {
    const updated = await QuestionModel.updateWithOptions(id, data);
    if (!updated) {
      throw new Error('QUESTION_NOT_FOUND');
    }
    return mapQuestionRow(updated);
  },

  async deleteQuestion(id: number): Promise<void> {
    const deleted = await QuestionModel.deleteById(id);
    if (!deleted) {
      throw new Error('QUESTION_NOT_FOUND');
    }
  },
};