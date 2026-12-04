export interface AnalyticsScope {
  teacherId?: number;
  classId?: number;
  schoolYear?: string;
  studentId?: number;
}

export interface AnalyticsOverviewQueryDTO {
  classId?: number;
  schoolYear?: string;
  unitId?: number;
}

export interface KcMasteryQueryDTO {
  classId?: number;
  schoolYear?: string;
  unitId?: number;
  category?: string;
  studentId?: number;
  search?: string;
}

export interface ScoreDistributionQueryDTO {
  classId?: number;
  schoolYear?: string;
  examId?: number;
  unitId?: number;
  fromDate?: string;
  toDate?: string;
}

export interface KnowledgeGapsQueryDTO {
  classId?: number;
  schoolYear?: string;
  unitId?: number;
  category?: string;
  search?: string;
  minFailRate?: number;
  limit?: number;
}

export interface GradeDistributionCounts {
  excellent: number; // >= 8.0
  good: number;      // 6.5 - 7.99
  average: number;   // 5.0 - 6.49
  weak: number;      // < 5.0
}

export interface ClassAnalyticsSummaryDTO {
  classId: number;
  className: string;
  grade: number;
  schoolYear: string;
  teacherId: number;
  teacherName: string;
  studentCount: number;
  submittedStudentCount: number;
  submissionRate: number;
  averageScore: number;
  gradeDistribution: GradeDistributionCounts;
  currentUnit: string | null;
}

export interface UnitProgressAnalyticsDTO {
  unitId: number;
  unitNumber: number;
  unitTitle: string;
  totalLessons: number;
  completedStudentsCount: number;
  completionRate: number;
}

export interface AnalyticsOverviewResponseDTO {
  summary: {
    totalClasses: number;
    totalStudents: number;
    totalExamsTaken: number;
    submissionRate: number;
    averageScore: number;
    passRate: number;
    averageKcMasteryPercent: number;
    unitCompletionRate: number;
    masteryThreshold: number;
  };
  classSummaries: ClassAnalyticsSummaryDTO[];
  unitProgress: UnitProgressAnalyticsDTO[];
}

export interface SkillMasterySummaryDTO {
  category: string;
  kcCount: number;
  trackedRecords: number;
  masteredRecords: number;
  avgMasteryScore: number;
  masteryPercentage: number;
}

export interface KcMasteryItemDTO {
  kcId: number;
  kcCode: string;
  kcName: string;
  category: string;
  description: string | null;
  unitId: number;
  unitNumber: number | null;
  unitTitle: string | null;
  trackedStudents: number;
  masteredStudents: number;
  weakStudents: number;
  avgMasteryScore: number;
  masteryPercentage: number;
  statusBreakdown: {
    mastered: number;
    inProgress: number;
    needsReview: number;
  };
}

export interface KcMasteryResponseDTO {
  masteryThreshold: number;
  overallMasteryRate: number;
  skillBreakdown: SkillMasterySummaryDTO[];
  items: KcMasteryItemDTO[];
}

export interface GradeBandDetailDTO {
  label: string;
  minScore: number;
  maxScore: number;
  count: number;
  percentage: number;
}

export interface ScoreHistogramBucketDTO {
  range: string;
  min: number;
  max: number;
  count: number;
  percentage: number;
}

export interface ScoreTrendPointDTO {
  date: string;
  submissionCount: number;
  averageScore: number;
}

export interface ExamScoreBreakdownDTO {
  examId: number;
  examTitle: string;
  examType: string;
  submissions: number;
  averageScore: number;
  passRate: number;
}

export interface ScoreDistributionResponseDTO {
  summary: {
    totalSubmissions: number;
    distinctStudents: number;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
    medianScore: number;
    passRate: number;
  };
  gradeBands: {
    excellent: GradeBandDetailDTO;
    good: GradeBandDetailDTO;
    average: GradeBandDetailDTO;
    weak: GradeBandDetailDTO;
  };
  histogram: ScoreHistogramBucketDTO[];
  scoreTrend: ScoreTrendPointDTO[];
  byExam: ExamScoreBreakdownDTO[];
}

export interface AffectedStudentDTO {
  studentId: number;
  fullName: string;
  classId: number | null;
  className: string | null;
  masteryScore: number;
  masteryPercent: number;
}

export interface KnowledgeGapItemDTO {
  kcId: number;
  kcCode: string;
  kcName: string;
  category: string;
  unitId: number;
  unitNumber: number | null;
  unitTitle: string | null;
  classId: number | null;
  className: string | null;
  affectedStudentCount: number;
  totalStudents: number;
  failRate: number;
  avgMasteryScore: number;
  avgMasteryPercent: number;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  recommendation: string;
  affectedStudents: AffectedStudentDTO[];
}

export interface KnowledgeGapsResponseDTO {
  masteryThreshold: number;
  totalGaps: number;
  summaryByCategory: Record<string, number>;
  items: KnowledgeGapItemDTO[];
}

export interface StudentKcDetailDTO {
  kcId: number;
  kcCode: string;
  kcName: string;
  category: string;
  unitId: number;
  unitNumber: number | null;
  unitTitle: string | null;
  masteryScore: number;
  masteryPercent: number;
  priorityLevel: number;
  status: string | null;
  isGap: boolean;
  updatedAt: Date | null;
}

export interface StudentRecentExamDTO {
  examHistoryId: number;
  examId: number;
  examTitle: string;
  examType: string;
  score: number;
  totalCorrect: number;
  totalWrong: number;
  timeSpentSeconds: number;
  submittedAt: Date;
}

export interface StudentUnitProgressDTO {
  unitId: number;
  unitNumber: number;
  unitTitle: string;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  isCompleted: boolean;
}

export interface StudentAnalyticsResponseDTO {
  student: {
    id: number;
    fullName: string;
    email: string | null;
    classroomId: number | null;
    classroomName: string | null;
    schoolYear: string | null;
  };
  summary: {
    averageScore: number;
    totalExamsTaken: number;
    highestScore: number;
    completedLessons: number;
    totalLessons: number;
    completedUnits: number;
    totalUnits: number;
    lessonCompletionRate: number;
    overallKcMasteryPercent: number;
    masteryThreshold: number;
  };
  unitProgress: StudentUnitProgressDTO[];
  skillBreakdown: SkillMasterySummaryDTO[];
  kcMasteries: StudentKcDetailDTO[];
  knowledgeGaps: StudentKcDetailDTO[];
  recentExams: StudentRecentExamDTO[];
}
