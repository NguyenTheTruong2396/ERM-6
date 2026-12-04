import { LessonProgramModel, IAnswerBook } from './lesson_program.model';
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

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'have', 'has', 'had',
  'are', 'was', 'were', 'can', 'will', 'not', 'but', 'they', 'them', 'she',
  'her', 'his', 'our', 'their', 'you', 'your', 'what', 'when', 'where', 'who',
  'how', 'which', 'one', 'two', 'three', 'four', 'five', 'new', 'day', 'look',
  'read', 'listen', 'repeat', 'write', 'work', 'pairs', 'groups', 'words',
  'word', 'pictures', 'picture', 'sentences', 'sentence', 'gaps', 'gap',
  'correct', 'answer', 'answers', 'tick', 'match', 'choose', 'complete',
  'again', 'each', 'box', 'then', 'about', 'into', 'your', 'find', 'use',
]);

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[_]+/g, ' ')
    .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF\s'-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function extractActivitySearchTerms(act: Record<string, any>): {
  instruction: string;
  tokens: string[];
  contentTokenCount: number;
  hasExerciseContent: boolean;
} {
  const instruction = String(act.instruction || '').trim().toLowerCase();
  const chunks: string[] = [];
  let hasExerciseContent = false;

  const pushItems = (list: any[]) => {
    hasExerciseContent = true;
    for (const item of list) {
      if (item && typeof item === 'object') {
        chunks.push(String(item.statement || item.text || item.question || item.description || ''));
        if (item.options && typeof item.options === 'object') {
          chunks.push(Array.isArray(item.options) ? item.options.join(' ') : Object.values(item.options).join(' '));
        }
      } else if (typeof item === 'string') {
        chunks.push(item);
      }
    }
  };

  if (Array.isArray(act.items) && act.items.length > 0) pushItems(act.items);
  if (Array.isArray(act.statements) && act.statements.length > 0) pushItems(act.statements);
  if (Array.isArray(act.sentences) && act.sentences.length > 0) pushItems(act.sentences);
  if (Array.isArray(act.word_box) && act.word_box.length > 0) {
    hasExerciseContent = true;
    chunks.push(act.word_box.join(' '));
  }
  if (Array.isArray(act.words) && act.words.length > 0) {
    hasExerciseContent = true;
    chunks.push(act.words.join(' '));
  }
  if (typeof act.example === 'string' && act.example.trim()) {
    hasExerciseContent = true;
    chunks.push(act.example);
  }
  if (Array.isArray(act.prompts) && act.prompts.length > 0) {
    hasExerciseContent = true;
    for (const pr of act.prompts) {
      if (pr && typeof pr === 'object') chunks.push(String(pr.cues || pr.text || ''));
    }
  }
  if (!hasExerciseContent && act.type !== 'dialogue' && Array.isArray(act.lines)) {
    for (const ln of act.lines.slice(0, 4)) {
      if (ln && typeof ln === 'object') chunks.push(String(ln.text || ''));
    }
  }

  const instrTokens = normalizeWords(instruction);
  const contentTokens = normalizeWords(chunks.join(' '));
  const tokens = Array.from(new Set([...instrTokens, ...contentTokens]));
  return { instruction, tokens, contentTokenCount: contentTokens.length, hasExerciseContent };
}

function matchAnswerBookRowsForLesson(
  rawContents: any,
  lessonId: number,
  unitId: number,
  allAnswerRows: IAnswerBook[],
): IAnswerBook[] {
  let contents = rawContents;
  if (typeof contents === 'string') {
    try {
      contents = JSON.parse(contents);
    } catch {
      contents = null;
    }
  }

  const activities: Record<string, any>[] = [];
  if (contents && typeof contents === 'object') {
    if (Array.isArray(contents.activities)) {
      for (const a of contents.activities) {
        if (a && typeof a === 'object') activities.push(a);
      }
    }
    if (Array.isArray(contents.sections)) {
      for (const s of contents.sections) {
        if (s && typeof s === 'object' && Array.isArray(s.activities)) {
          for (const a of s.activities) {
            if (a && typeof a === 'object') activities.push(a);
          }
        }
      }
    }
  }

  if (activities.length === 0) {
    return allAnswerRows.filter((ab) => ab.lesson_id === lessonId);
  }

  const matched: IAnswerBook[] = [];
  const usedIds = new Set<number>();

  for (const act of activities) {
    const num = Number(act.number);
    if (!Number.isInteger(num) || num <= 0) continue;

    const { instruction, tokens, contentTokenCount, hasExerciseContent } = extractActivitySearchTerms(act);
    if (act.type === 'dialogue' && !hasExerciseContent) continue;

    const expectedCode = `EX_${num}`;
    const candidates = allAnswerRows.filter(
      (ab) =>
        !usedIds.has(ab.id) &&
        ((ab.exercise_code || '').toUpperCase() === expectedCode ||
          Number(ab.question_number) === num),
    );
    if (candidates.length === 0) continue;

    let bestRow: IAnswerBook | null = null;
    let bestScore = 0;

    for (const cand of candidates) {
      const haystack = `${cand.explanation || ''}\n${cand.correct_answer || ''}`.toLowerCase();
      let score = 0;

      const cleanInstr = instruction.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
      const prefix = cleanInstr.slice(0, Math.min(cleanInstr.length, 28));
      const instrMatched = prefix.length >= 12 && haystack.includes(prefix);
      if (instrMatched) {
        score += 12;
      }

      let tokenHits = 0;
      for (const tok of tokens) {
        if (haystack.includes(tok)) tokenHits += 1;
      }
      if (hasExerciseContent && contentTokenCount >= 3 && tokenHits < 2) {
        continue;
      }
      score += tokenHits;

      if (cand.ab_unit_id === unitId && (instrMatched || tokenHits >= 3)) {
        score += 2;
      }
      if (cand.lesson_id === lessonId && (instrMatched || tokenHits >= 3)) {
        score += 2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestRow = cand;
      }
    }

    const minThreshold = hasExerciseContent ? 4 : 12;
    if (bestRow && bestScore >= minThreshold) {
      usedIds.add(bestRow.id);
      matched.push(bestRow);
    }
  }

  return matched;
}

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
    const [vocabRows, grammarRows, allAnswerRows, history] = await Promise.all([
      LessonProgramModel.findVocabByLesson(lessonId),
      LessonProgramModel.findGrammarByLesson(lessonId),
      LessonProgramModel.findAllAnswerBook(),
      LessonProgramModel.findLearningHistory(studentId, lessonId),
    ]);

    const matchedAnswerRows = matchAnswerBookRowsForLesson(lesson.contents, lessonId, lesson.unit_id, allAnswerRows);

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

    const answerBook: AnswerBookDto[] = matchedAnswerRows.map((a) => ({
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

  async getGrammarByUnit(unitId: number): Promise<GrammarDto[]> {
    const grammarRows = await LessonProgramModel.findGrammarByUnit(unitId);
    return grammarRows.map((g) => ({
      id: g.id,
      title: g.title,
      ruleSummary: g.rule_sumary,
      formula: g.formula,
      signals: g.signals,
      example: g.example,
    }));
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
