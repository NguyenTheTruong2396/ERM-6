export interface QuestionOptionInputDto {
  optionText: string;
  imageUrl?: string | null;
  isCorrect: boolean;
  orderIndex: number;
}

export interface CreateQuestionDto {
  unitId?: number | null;
  kcId?: number | null;
  skill: string;
  difficulty: string;
  questionType: string;
  content: string;
  mediaUrl?: string | null;
  sampleAudioUrl?: string | null;
  explanation?: string | null;
  options: QuestionOptionInputDto[];
}

export interface UpdateQuestionDto extends CreateQuestionDto {}

export interface GetQuestionsQueryDto {
  page?: number;
  limit?: number;
  unitId?: number;
  kcId?: number;
  skill?: string;
  difficulty?: string;
  keyword?: string;
}

export interface QuestionOptionResponseDto {
  id: number;
  questionId: number;
  optionText: string;
  imageUrl: string | null;
  isCorrect: boolean;
  orderIndex: number;
}

export interface QuestionResponseDto {
  id: number;
  unitId: number | null;
  kcId: number | null;
  skill: string;
  difficulty: string;
  questionType: string;
  content: string;
  mediaUrl: string | null;
  sampleAudioUrl: string | null;
  explanation: string | null;
  options: QuestionOptionResponseDto[];
}