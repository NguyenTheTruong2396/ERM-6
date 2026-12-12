import { TestModel, IUnitProgressRow } from './test.model';
import {
  MilestoneCode,
  MilestoneStatusDto,
  TestAnswerKeyResponseDto,
  TestPaperResponseDto,
} from './test.dto';

const MAX_QUESTIONS_PER_TEST = 20;
const CHUNK_SIZE = 3; // Cứ 3 Unit tạo 1 bài kiểm tra định kỳ

interface DynamicMilestone {
  code: MilestoneCode;
  title: string;
  units: IUnitProgressRow[];
  durationMinutes: number; 
}

/** Tự động chia danh sách Unit thật trong DB thành từng cụm 3 Unit + 1 bài tổng hợp cuối khóa */
function buildDynamicMilestones(dbUnits: IUnitProgressRow[]): DynamicMilestone[] {
  if (dbUnits.length === 0) return [];

  const result: DynamicMilestone[] = [];

  for (let i = 0; i < dbUnits.length; i += CHUNK_SIZE) {
    const chunk = dbUnits.slice(i, i + CHUNK_SIZE);
    const startNum = chunk[0].unit_number;
    const endNum = chunk[chunk.length - 1].unit_number;
    const periodIndex = Math.floor(i / CHUNK_SIZE) + 1;

    result.push({
      code: `MILESTONE_${startNum}_${endNum}` as MilestoneCode,
      title: `Bài kiểm tra định kỳ ${periodIndex} (Unit ${startNum} - Unit ${endNum})`,
      units: chunk,
      durationMinutes: 45,
    });
  }

  // Thêm bài kiểm tra tổng hợp toàn bộ các Unit đang có trong DB
  const firstUnit = dbUnits[0].unit_number;
  const lastUnit = dbUnits[dbUnits.length - 1].unit_number;
  result.push({
    code: `FINAL_${firstUnit}_${lastUnit}` as MilestoneCode,
    title: `Bài kiểm tra tổng hợp (Unit ${firstUnit} - Unit ${lastUnit})`,
    units: dbUnits,
    durationMinutes: 60,
  });

  return result;
}

export const TestService = {
  /** 1. Lấy danh sách bài kiểm tra động dựa trên dữ liệu Unit và tiến độ học thật */
  async getAvailableTests(userId: number): Promise<MilestoneStatusDto[]> {
    const dbUnits = await TestModel.getUnitsProgressAndQuestionCount(userId);
    const dynamicMilestones = buildDynamicMilestones(dbUnits);

    return dynamicMilestones.map((m) => {
      const completedUnits = m.units.filter(
        (u) => u.total_lessons > 0 && u.completed_lessons >= u.total_lessons,
      ).length;
      const availableQuestionsInPool = m.units.reduce(
        (sum, u) => sum + u.question_count,
        0,
      );

      return {
        code: m.code,
        title: m.title,
        unitNumbers: m.units.map((u) => u.unit_number),
        totalQuestions: Math.min(MAX_QUESTIONS_PER_TEST, availableQuestionsInPool),
        durationMinutes: m.durationMinutes,
        isUnlocked: m.units.length > 0 && completedUnits === m.units.length,
        completedUnits,
        requiredUnits: m.units.length,
      };
    });
  },

  /** 2. Sinh đề thi ngẫu nhiên cá nhân hóa từ question_bank thật */
  async generateRandomTest(
    userId: number,
    milestoneCode: MilestoneCode,
  ): Promise<TestPaperResponseDto> {
    const dbUnits = await TestModel.getUnitsProgressAndQuestionCount(userId);
    const dynamicMilestones = buildDynamicMilestones(dbUnits);
    const target = dynamicMilestones.find((m) => m.code === milestoneCode);

    if (!target) {
      throw new Error('INVALID_MILESTONE');
    }

    const completedUnits = target.units.filter(
      (u) => u.total_lessons > 0 && u.completed_lessons >= u.total_lessons,
    ).length;

    if (completedUnits < target.units.length) {
      throw new Error('MILESTONE_LOCKED');
    }

    const unitNumbers = target.units.map((u) => u.unit_number);
    const rawQuestions = await TestModel.getRandomQuestionsByUnitNumbers(
      unitNumbers,
      MAX_QUESTIONS_PER_TEST,
    );

    if (rawQuestions.length === 0) {
      throw new Error('NO_QUESTIONS_AVAILABLE');
    }

    const actualTotal = rawQuestions.length;
    const pointPerQuestion = Number((10 / actualTotal).toFixed(2));
    const lastUnitId = target.units[target.units.length - 1].unit_id;
    const examTitle = `${target.title} - User #${userId}`;

    const examId = await TestModel.createExamWithQuestions({
      title: examTitle,
      examType: target.code,
      unitId: lastUnitId,
      durationMinutes: target.durationMinutes,
      totalQuestions: actualTotal,
      passingScore: 5.0,
      questionIds: rawQuestions.map((q) => q.question_id),
      pointPerQuestion,
    });

    return {
      examId,
      title: examTitle,
      examType: target.code,
      unitId: lastUnitId,
      durationMinutes: target.durationMinutes,
      totalQuestions: actualTotal,
      passingScore: 5.0,
      isActive: true,
      questions: rawQuestions.map((q, idx) => ({
        questionId: q.question_id,
        parentId: q.parent_id ?? null,
        orderIndex: Number(q.order_index ?? 0),
        orderNumber: idx + 1,
        point: pointPerQuestion,
        skill: q.skill,
        difficulty: q.difficulty,
        questionType: q.question_type,
        content: q.content,
        mediaUrl: q.media_url,
        sampleAudioUrl: q.sample_audio_url,
        parentContent: q.parent_content ?? null,
        parentMediaUrl: q.parent_media_url ?? null,
        parentSampleAudioUrl: q.parent_sample_audio_url ?? null,
        options: (q.options || []).map((opt) => ({
          id: opt.id,
          optionText: opt.optionText,
          imageUrl: opt.imageUrl,
          orderIndex: opt.orderIndex,
        })),
      })),
    };
  },

  /** 3. Lấy lại nội dung đề thi theo examId */
  async getTestPaperById(examId: number): Promise<TestPaperResponseDto> {
    const data = await TestModel.findExamWithQuestionsById(examId);
    if (!data) {
      throw new Error('EXAM_NOT_FOUND');
    }

    return {
      examId: data.exam.id,
      title: data.exam.title,
      examType: data.exam.exam_type,
      unitId: data.exam.unit_id,
      durationMinutes: Number(data.exam.duration_minutes),
      totalQuestions: Number(data.exam.total_questions),
      passingScore: Number(data.exam.passing_score),
      isActive: Boolean(data.exam.is_active),
      questions: data.questions.map((q: any) => ({
        questionId: q.question_id,
        parentId: q.parent_id ?? null,
        orderIndex: Number(q.order_index ?? 0),
        orderNumber: Number(q.order_number),
        point: Number(q.point),
        skill: q.skill,
        difficulty: q.difficulty,
        questionType: q.question_type,
        content: q.content,
        mediaUrl: q.media_url,
        sampleAudioUrl: q.sample_audio_url,
        parentContent: q.parent_content ?? null,
        parentMediaUrl: q.parent_media_url ?? null,
        parentSampleAudioUrl: q.parent_sample_audio_url ?? null,
        options: (q.options || []).map((opt: any) => ({
          id: opt.id,
          optionText: opt.optionText,
          imageUrl: opt.imageUrl,
          orderIndex: opt.orderIndex,
        })),
      })),
    };
  },

  /** 4. Lấy bộ đáp án chuẩn của đề thi */
  async getTestAnswerKey(examId: number): Promise<TestAnswerKeyResponseDto> {
    const data = await TestModel.findExamWithQuestionsById(examId);
    if (!data) {
      throw new Error('EXAM_NOT_FOUND');
    }

    const answers = data.questions.map((q: any) => {
      const options: any[] = q.options || [];
      const correctOpt = options.find((o) => o.isCorrect === true) || null;
      return {
        orderNumber: Number(q.order_number),
        questionId: q.question_id,
        point: Number(q.point),
        correctOptionId: correctOpt ? correctOpt.id : null,
        correctOptionText: correctOpt ? correctOpt.optionText : null,
        explanation: q.explanation,
      };
    });

    return {
      examId: data.exam.id,
      title: data.exam.title,
      totalQuestions: Number(data.exam.total_questions),
      answers,
    };
  },

  /** 5. Đóng hoặc mở lại đề thi */
  async toggleExamStatus(examId: number, isActive: boolean): Promise<void> {
    const updated = await TestModel.updateExamActiveStatus(examId, isActive);
    if (!updated) {
      throw new Error('EXAM_NOT_FOUND');
    }
  },
};