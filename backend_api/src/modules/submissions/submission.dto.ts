// ─── Request DTOs ────────────────────────────────────────────────────────────

export interface SubmissionAnswerInputDto {
  questionId: number;
  selectedOptionId?: number | null;
  spokenText?: string | null;
  audioUrl?: string | null;
}

export interface SubmitExamRequestDto {
  examId: number;
  timeSpentSeconds: number;
  answers: SubmissionAnswerInputDto[];
}

// ─── Response & Internal DTOs ────────────────────────────────────────────────

export interface GradedQuestionDetailDto {
  orderNumber: number;
  questionId: number;
  kcId: number | null;
  skill: string;
  questionType: string;
  content: string;
  selectedOptionId: number | null;
  selectedOptionText: string | null;
  correctOptionId: number | null;
  correctOptionText: string | null;
  spokenText?: string | null;
  speakingScore?: number | null;
  speakingFeedback?: string | null;
  isCorrect: boolean;
  pointEarned: number;
  maxPoint: number;
  explanation: string | null;
}

export interface RoadmapRecommendationItemDto {
  step: number;
  actionType: 'VOCAB' | 'GRAMMAR' | 'SPEAKING' | 'PRACTICE';
  title: string;
  description: string;
  targetSkill: string;
  estimatedMinutes: number;
}

export interface SavedRoadmapEntryDto {
  id: number;
  studentId: number;
  kcId: number;
  priorityLevel: number;
  masteryScore: number;
  status: string;
  recommendationPlaylist: RoadmapRecommendationItemDto[];
  updatedAt: Date;
}

export interface SubmissionResultResponseDto {
  historyId: number;
  examId: number;
  title: string;
  score: number;
  passingScore: number;
  isPassed: boolean;
  totalQuestions: number;
  totalCorrect: number;
  totalWrong: number;
  timeSpentSeconds: number;
  submittedAt: Date;
  details: GradedQuestionDetailDto[];
  savedRoadmap: SavedRoadmapEntryDto[];
}

export interface SubmissionHistorySummaryDto {
  historyId: number;
  examId: number;
  title: string;
  examType: string;
  score: number;
  totalCorrect: number;
  totalWrong: number;
  timeSpentSeconds: number;
  submittedAt: Date;
}