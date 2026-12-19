// ─── Request DTOs ────────────────────────────────────────────────────────────

/** GET /units — query params (optional) */
export interface GetUnitsQueryDto {
  studentId?: number;
}

/** GET /units/:unitId/lessons — path + query */
export interface GetLessonsByUnitDto {
  unitId: number;
  studentId: number;
}

/** POST /lessons/:lessonId/progress */
export interface UpdateProgressDto {
  progressPercent: number;  // 0..100
}

/** POST /lessons/:lessonId/writing-check */
export interface WritingCheckRequestDto {
  content: string;         // bài viết của học sinh
  prompt?: string;         // đề bài (tùy chọn)
}

// ─── Response DTOs ───────────────────────────────────────────────────────────

export interface UnitResponseDto {
  id: number;
  unitNumber: number;
  title: string;
  description: string | null;
  bannerUrl: string | null;
  totalLessons: number;
  completedLessons: number;
}

export interface LessonListItemDto {
  id: number;
  unitId: number;
  title: string;
  orderIndex: number;
  progressPercent: number;
  isCompleted: boolean;
  isUnlocked: boolean;
}

export interface VocabDto {
  id: number;
  word: string;
  partOfSpeech: string;
  phonetic: string;
  meaning: string;
  audioUrl: string | null;
  imageUrl: string | null;
  exampleSentence: string | null;
}

export interface GrammarDto {
  id: number;
  title: string;
  ruleSummary: string | null;
  formula: string;
  signals: string | null;
  example: string | null;
}

export interface AnswerBookDto {
  id: number;
  exerciseCode: string;
  questionNumber: number;
  questionType: string;
  correctAnswer: string;
  explanation: string;
}

export interface LessonDetailDto {
  id: number;
  unitId: number;
  unitTitle: string;
  title: string;
  orderIndex: number;
  contents: any | null;
  progressPercent: number;
  isCompleted: boolean;
  vocab: VocabDto[];
  grammar: GrammarDto[];
  answerBook: AnswerBookDto[];
}

export interface ProgressResponseDto {
  studentId: number;
  lessonId: number;
  progressPercent: number;
  isCompleted: boolean;
  lastAccessedAt: Date;
}

export interface LessonHintRequestDto {
  activityNumber?: number;
  activityType?: string;
  instruction?: string;
  questionText?: string;
}

export interface LessonHintResponseDto {
  source: 'ai' | 'rule';
  knowledgeTip: string;
  howToDoSteps: string[];
  keywords: string[];
  relatedGrammar: { title: string; formula: string; signals: string | null }[];
  relatedVocab: { word: string; meaning: string }[];
}
