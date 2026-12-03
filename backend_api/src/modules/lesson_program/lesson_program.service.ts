import { LessonProgramModel } from './lesson_program.model';
import { AiService } from '../ai/ai.service';
import { WritingCheckInputDto, WritingCheckResultDto } from '../ai/ai.dto';
import {
  UnitResponseDto,
  LessonListItemDto,
  LessonDetailDto,
  VocabDto,
  GrammarDto,
  AnswerBookDto,
  ProgressResponseDto,
} from './lesson_program.dto';

export const LessonProgramService = {

  // ── 1. Danh sách Unit kèm tiến độ ────────────────────────────────────────

  async getUnits(studentId: number): Promise<UnitResponseDto[]> {
    const rows = await LessonProgramModel.findAllUnitsWithProgress(studentId);
    return rows.map((u) => ({
      id: u.id,
      unitNumber: u.unit_number,
      title: u.title,
      description: u.description,
      bannerUrl: u.banner_url,
      totalLessons: u.total_lessons,
      completedLessons: u.completed_lessons,
    }));
  },

  // ── 2. Danh sách bài học theo Unit + logic mở khóa ────────────────────────

  async getLessonsByUnit(unitId: number, studentId: number): Promise<LessonListItemDto[]> {
    const rows = await LessonProgramModel.findLessonsByUnit(unitId, studentId);

    return rows.map((lesson, index) => {
      // Bài đầu tiên luôn mở; bài tiếp theo mở khi bài trước đã hoàn thành
      const isUnlocked = index === 0 || rows[index - 1].is_completed === true;

      return {
        id: lesson.id,
        unitId: lesson.unit_id,
        title: lesson.title,
        orderIndex: lesson.order_index,
        progressPercent: Number(lesson.progress_percent),
        isCompleted: Boolean(lesson.is_completed),
        isUnlocked,
      };
    });
  },

  // ── 3. Chi tiết bài học ───────────────────────────────────────────────────

  async getLessonDetail(lessonId: number, studentId: number): Promise<LessonDetailDto> {
    const lesson = await LessonProgramModel.findLessonById(lessonId);
    if (!lesson) {
      throw new Error('LESSON_NOT_FOUND');
    }

    // Kiểm tra xem bài học này đã được mở khóa với studentId hiện tại chưa
    const unitLessons = await this.getLessonsByUnit(lesson.unit_id, studentId);
    const currentLessonState = unitLessons.find((item) => item.id === lessonId);

    if (currentLessonState && !currentLessonState.isUnlocked) {
      throw new Error('LESSON_LOCKED');
    }

    // Lấy dữ liệu chi tiết song song
    const [vocabRows, grammarRows, answerRows, history] = await Promise.all([
      LessonProgramModel.findVocabByLesson(lessonId),
      LessonProgramModel.findGrammarByLesson(lessonId),
      LessonProgramModel.findAnswerBookByLesson(lessonId),
      LessonProgramModel.findLearningHistory(studentId, lessonId),
    ]);

    const vocab: VocabDto[] = vocabRows.map((v) => ({
      id: v.id,
      word: v.word,
      partOfSpeech: v.part_of_speech,
      phonetic: v.phonetic,
      meaning: v.meaning,
      audioUrl: v.audio_url,
      imageUrl: v.image_url,
      exampleSentence: v.example_sentence,
    }));

    const grammar: GrammarDto[] = grammarRows.map((g) => ({
      id: g.id,
      title: g.title,
      ruleSummary: g.rule_sumary,
      formula: g.formula,
      signals: g.signals,
      example: g.example,
    }));

    const answerBook: AnswerBookDto[] = answerRows.map((a) => ({
      id: a.id,
      exerciseCode: a.exercise_code,
      questionNumber: a.question_number,
      questionType: a.question_type,
      correctAnswer: a.correct_answer,
      explanation: a.explanation,
    }));

    return {
      id: lesson.id,
      unitId: lesson.unit_id,
      unitTitle: lesson.unit_title,
      title: lesson.title,
      orderIndex: lesson.order_index,
      contents: lesson.contents ?? null,
      progressPercent: history ? Number(history.progress_percent) : 0,
      isCompleted: history ? Boolean(history.is_completed) : false,
      vocab,
      grammar,
      answerBook,
    };
  },

  // ── 4. Cập nhật tiến độ ───────────────────────────────────────────────────

  async updateProgress(
    studentId: number,
    lessonId: number,
    progressPercent: number,
  ): Promise<ProgressResponseDto> {
    // Kiểm tra bài học tồn tại
    const lesson = await LessonProgramModel.findLessonById(lessonId);
    if (!lesson) {
      throw new Error('LESSON_NOT_FOUND');
    }

    // Không cho tiến độ tụt lùi
    const existing = await LessonProgramModel.findLearningHistory(studentId, lessonId);
    const oldProgress = existing ? Number(existing.progress_percent) : 0;
    const finalProgress = Math.max(oldProgress, progressPercent);
    const isCompleted = finalProgress >= 100;

    const result = await LessonProgramModel.upsertProgress(
      studentId,
      lessonId,
      finalProgress,
      isCompleted,
    );

    return {
      studentId: result.student_id,
      lessonId: result.lesson_id,
      progressPercent: Number(result.progress_percent),
      isCompleted: Boolean(result.is_completed),
      lastAccessedAt: result.last_accessed_at,
    };
  },

  // ── 5. Chấm bài viết Writing bằng Qwen AI ────────────────────────────────

  async checkWriting(
    lessonId: number,
    content: string,
    prompt?: string,
  ): Promise<WritingCheckResultDto> {
    // Lấy ngữ cảnh bài học để AI chấm chính xác hơn
    const lesson = await LessonProgramModel.findLessonById(lessonId);
    if (!lesson) {
      throw new Error('LESSON_NOT_FOUND');
    }

    const grammarRows = await LessonProgramModel.findGrammarByLesson(lessonId);
    const grammarContext = grammarRows.map(
      (g) => `${g.title}: ${g.formula}`,
    );

    const input: WritingCheckInputDto = {
      lessonTitle: `${lesson.unit_title} – ${lesson.title}`,
      grammarContext,
      prompt: prompt || 'Write a short paragraph using the grammar and vocabulary from this lesson.',
      content,
    };

    return AiService.evaluateWriting(input);
  },
};
