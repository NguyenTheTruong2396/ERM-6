export interface GetStudyPlanParamsDto {
  userId: number;
}

export interface UserWeaknessDto {
  kc_id: number;
  unit_id: number;
  code: string;
  name: string;
  category: string;
  description: string | null;
  mastery_score: number;
  attempts_count: number;
}

export interface WeakAreaAdviceDto {
  unit_id: number;
  code: string;
  category: string;
  advice: string;
}

export interface StudyPlanResponseDto {
  summary: string;
  weak_areas: WeakAreaAdviceDto[];
  recommended_skills: string[];
}

export interface PronunciationCoachInputDto {
  target_text: string;
  phonetic: string | null;
  transcript: string;
  wrong_words: {
    expected_word: string;
    spoken_word: string | null;
    status: string;
  }[];
}

export interface PronunciationFeedbackDto {
  feedback: string;
  tips: string[];
}

export interface OllamaChatResponseDto {
  model: string;
  created_at: string;
  message?: {
    role: string;
    content?: string;
  };
  done: boolean;
}

// ─── Writing Check DTOs (used by lesson_program module) ──────────────────────

export interface WritingCheckInputDto {
  lessonTitle: string;
  grammarContext: string[];   // Danh sách ngữ pháp trọng tâm trong bài
  prompt: string;             // Đề bài
  content: string;            // Bài viết của học sinh
}

export interface GrammarErrorDto {
  original: string;
  correction: string;
  explanation_vi: string;
}

export interface WritingCheckResultDto {
  score: number;              // 0..10
  is_passed: boolean;
  grammar_errors: GrammarErrorDto[];
  vocabulary_suggestions: string[];
  overall_feedback: string;
  corrected_version: string;
}

export interface WeakKnowledgeInput {
  kcId: number;
  kcCode: string;
  kcName: string;
  skill: string;
  masteryScore: number;
  wrongExamples: string[];
}

export interface ExerciseHintInputDto {
  lessonTitle: string;
  activityNumber?: number;
  activityType?: string;
  instruction: string;
  sampleQuestion?: string;
  grammarContext: string[];
  vocabContext: string[];
}

export interface ExerciseHintResultDto {
  knowledgeTip: string;
  howToDoSteps: string[];
  keywords: string[];
}
