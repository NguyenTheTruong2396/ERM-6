export type MilestoneCode =
  | 'MILESTONE_1_3'
  | 'MILESTONE_4_6'
  | 'MILESTONE_7_9'
  | 'MILESTONE_10_12'
  | 'FINAL_1_12';

// ─── Request DTOs ────────────────────────────────────────────────────────────

export interface GenerateTestRequestDto {
  milestoneCode: MilestoneCode;
}

// ─── Response DTOs ───────────────────────────────────────────────────────────

export interface MilestoneStatusDto {
  code: MilestoneCode;
  title: string;
  unitNumbers: number[];
  totalQuestions: number;
  durationMinutes: number;
  isUnlocked: boolean;
  completedUnits: number;
  requiredUnits: number;
}

export interface TestOptionViewDto {
  id: number;
  optionText: string;
  imageUrl: string | null;
  orderIndex: number;
}

export interface TestQuestionViewDto {
  questionId: number;
  parentId: number | null;
  orderIndex: number;
  orderNumber: number;
  point: number;
  skill: string;
  difficulty: string;
  questionType: string;
  content: string;
  mediaUrl: string | null;
  sampleAudioUrl: string | null;
  parentContent: string | null;
  parentMediaUrl: string | null;
  parentSampleAudioUrl: string | null;
  options: TestOptionViewDto[];
}

export interface TestPaperResponseDto {
  examId: number;
  title: string;
  examType: string;
  unitId: number | null;
  durationMinutes: number;
  totalQuestions: number;
  passingScore: number;
  isActive: boolean;
  questions: TestQuestionViewDto[];
}

export interface TestAnswerItemDto {
  orderNumber: number;
  questionId: number;
  point: number;
  correctOptionId: number | null;
  correctOptionText: string | null;
  explanation: string | null;
}

export interface TestAnswerKeyResponseDto {
  examId: number;
  title: string;
  totalQuestions: number;
  answers: TestAnswerItemDto[];
}