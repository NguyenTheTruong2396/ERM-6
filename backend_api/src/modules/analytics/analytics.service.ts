import { AnalyticsModel } from './analytics.model';
import {
  AnalyticsOverviewQueryDTO,
  AnalyticsOverviewResponseDTO,
  AnalyticsScope,
  KcMasteryItemDTO,
  KcMasteryQueryDTO,
  KcMasteryResponseDTO,
  KnowledgeGapItemDTO,
  KnowledgeGapsQueryDTO,
  KnowledgeGapsResponseDTO,
  ScoreDistributionQueryDTO,
  ScoreDistributionResponseDTO,
  ScoreHistogramBucketDTO,
  SkillMasterySummaryDTO,
  StudentAnalyticsResponseDTO,
  StudentKcDetailDTO,
} from './analytics.dto';

const ADMIN_ROLE_ID = 1;
const TEACHER_ROLE_ID = 2;
const STUDENT_ROLE_ID = 3;
const PARENT_ROLE_ID = 4;

const round = (val: number, decimals = 1): number => {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
};

async function resolveAnalyticsScope(
  requester: { userId: number; roleId: number },
  filters: { classId?: number; schoolYear?: string }
): Promise<AnalyticsScope> {
  const scope: AnalyticsScope = {
    classId: filters.classId,
    schoolYear: filters.schoolYear?.trim() || undefined,
  };

  if (requester.roleId === TEACHER_ROLE_ID) {
    scope.teacherId = requester.userId;
    if (filters.classId !== undefined) {
      const cls = await AnalyticsModel.getClassroomOwner(filters.classId);
      if (!cls) throw new Error('CLASS_NOT_FOUND');
      if (cls.teacher_id !== requester.userId) {
        throw new Error('FORBIDDEN_CLASS_ACCESS');
      }
    }
  } else if (filters.classId !== undefined) {
    const cls = await AnalyticsModel.getClassroomOwner(filters.classId);
    if (!cls) throw new Error('CLASS_NOT_FOUND');
  }

  return scope;
}

function buildRecommendation(category: string, kcName: string, failRate: number): string {
  const cat = category.toUpperCase();
  const urgency =
    failRate >= 30
      ? 'Ưu tiên ôn tập toàn lớp trên tiết học chính khóa'
      : 'Giao bài tập bổ trợ cá nhân hóa cho nhóm học sinh chưa đạt';

  if (cat.includes('GRAMMAR')) {
    return `${urgency}: Hệ thống lại cấu trúc và bài tập vận dụng cho "${kcName}".`;
  }
  if (cat.includes('VOCAB')) {
    return `${urgency}: Tổ chức luyện Flashcard và kiểm tra nhanh ngữ cảnh với "${kcName}".`;
  }
  if (cat.includes('PRONUN') || cat.includes('SPEAK')) {
    return `${urgency}: Sử dụng module Speech-AI luyện phát âm mẫu cho "${kcName}".`;
  }
  if (cat.includes('LISTEN')) {
    return `${urgency}: Tăng cường bài tập nghe phân biệt và Audio SGK cho "${kcName}".`;
  }
  return `${urgency}: Bổ sung bài tập vi mô (micro-learning) cho chủ điểm "${kcName}".`;
}

function buildSkillBreakdown(
  rows: { category: string; tracked: number; mastered: number; avgScore: number }[]
): SkillMasterySummaryDTO[] {
  const map = new Map<
    string,
    { kcCount: number; trackedRecords: number; masteredRecords: number; weightedSum: number }
  >();

  for (const r of rows) {
    const key = r.category || 'OTHER';
    const curr = map.get(key) ?? {
      kcCount: 0,
      trackedRecords: 0,
      masteredRecords: 0,
      weightedSum: 0,
    };
    curr.kcCount += 1;
    curr.trackedRecords += r.tracked;
    curr.masteredRecords += r.mastered;
    curr.weightedSum += r.avgScore * r.tracked;
    map.set(key, curr);
  }

  return Array.from(map.entries()).map(([category, agg]) => {
    const avgScore = agg.trackedRecords > 0 ? agg.weightedSum / agg.trackedRecords : 0;
    return {
      category,
      kcCount: agg.kcCount,
      trackedRecords: agg.trackedRecords,
      masteredRecords: agg.masteredRecords,
      avgMasteryScore: round(avgScore, 4),
      masteryPercentage: round(avgScore * 100, 1),
    };
  });
}

export const AnalyticsService = {
  /** 1. Dashboard Tổng quan (Admin toàn trường hoặc Teacher các lớp phụ trách) */
  async getOverview(
    requester: { userId: number; roleId: number },
    query: AnalyticsOverviewQueryDTO
  ): Promise<AnalyticsOverviewResponseDTO> {
    const scope = await resolveAnalyticsScope(requester, query);
    const masteryThreshold = await AnalyticsModel.getMasteryThreshold();

    const [classRows, metrics] = await Promise.all([
      AnalyticsModel.getClassSummaries(scope),
      AnalyticsModel.getOverviewMetrics(scope, masteryThreshold, query.unitId),
    ]);

    const classSummaries = classRows.map((r: any) => {
      const studentCount = Number(r.student_count ?? 0);
      const submittedStudentCount = Number(r.submitted_student_count ?? 0);
      return {
        classId: Number(r.class_id),
        className: r.class_name,
        grade: Number(r.grade),
        schoolYear: r.school_year,
        teacherId: Number(r.teacher_id),
        teacherName: r.teacher_name,
        studentCount,
        submittedStudentCount,
        submissionRate:
          studentCount > 0 ? round((submittedStudentCount / studentCount) * 100, 1) : 0,
        averageScore: Number(r.average_score ?? 0),
        gradeDistribution: {
          excellent: Number(r.excellent_count ?? 0),
          good: Number(r.good_count ?? 0),
          average: Number(r.average_count ?? 0),
          weak: Number(r.weak_count ?? 0),
        },
        currentUnit: r.current_unit ?? null,
      };
    });

    const totalStudents = metrics.totalStudents;
    const totalExamsTaken = Number(metrics.examStats.total_exams_taken ?? 0);
    const submittedStudents = Number(metrics.examStats.submitted_students ?? 0);
    const passedCount = Number(metrics.examStats.passed_count ?? 0);

    const totalPossibleLessons = metrics.unitProgressRows.reduce(
      (acc, u) => acc + Number(u.total_lessons) * totalStudents,
      0
    );
    const totalCompletedLessons = metrics.unitProgressRows.reduce(
      (acc, u) => acc + Number(u.total_completed_lessons),
      0
    );

    const unitProgress = metrics.unitProgressRows.map((u) => {
      const completedStudentsCount = Number(u.completed_students_count ?? 0);
      return {
        unitId: Number(u.unit_id),
        unitNumber: Number(u.unit_number),
        unitTitle: u.unit_title,
        totalLessons: Number(u.total_lessons),
        completedStudentsCount,
        completionRate:
          totalStudents > 0 ? round((completedStudentsCount / totalStudents) * 100, 1) : 0,
      };
    });

    return {
      summary: {
        totalClasses: classSummaries.length,
        totalStudents,
        totalExamsTaken,
        submissionRate:
          totalStudents > 0 ? round((submittedStudents / totalStudents) * 100, 1) : 0,
        averageScore: Number(metrics.examStats.average_score ?? 0),
        passRate: totalExamsTaken > 0 ? round((passedCount / totalExamsTaken) * 100, 1) : 0,
        averageKcMasteryPercent: round(Number(metrics.avgMastery) * 100, 1),
        unitCompletionRate:
          totalPossibleLessons > 0
            ? round((totalCompletedLessons / totalPossibleLessons) * 100, 1)
            : 0,
        masteryThreshold,
      },
      classSummaries,
      unitProgress,
    };
  },

  /** 2. Theo dõi kiến thức — Tỷ lệ nắm vững từng KC & kỹ năng */
  async getKcMastery(
    requester: { userId: number; roleId: number },
    query: KcMasteryQueryDTO
  ): Promise<KcMasteryResponseDTO> {
    const scope = await resolveAnalyticsScope(requester, query);
    if (query.studentId !== undefined) {
      scope.studentId = query.studentId;
    }

    const masteryThreshold = await AnalyticsModel.getMasteryThreshold();
    const rows = await AnalyticsModel.getKcMasteryStats(scope, query, masteryThreshold);

    const items: KcMasteryItemDTO[] = rows.map((r: any) => {
      const avgScore = Number(r.avg_mastery_score ?? 0);
      return {
        kcId: Number(r.kc_id),
        kcCode: r.kc_code,
        kcName: r.kc_name,
        category: r.category,
        description: r.description ?? null,
        unitId: Number(r.unit_id),
        unitNumber: r.unit_number !== null ? Number(r.unit_number) : null,
        unitTitle: r.unit_title ?? null,
        trackedStudents: Number(r.tracked_students ?? 0),
        masteredStudents: Number(r.mastered_students ?? 0),
        weakStudents: Number(r.weak_students ?? 0),
        avgMasteryScore: round(avgScore, 4),
        masteryPercentage: round(avgScore * 100, 1),
        statusBreakdown: {
          mastered: Number(r.status_mastered ?? 0),
          inProgress: Number(r.status_in_progress ?? 0),
          needsReview: Number(r.status_needs_review ?? 0),
        },
      };
    });

    const totalTracked = items.reduce((sum, i) => sum + i.trackedStudents, 0);
    const totalMastered = items.reduce((sum, i) => sum + i.masteredStudents, 0);

    const skillBreakdown = buildSkillBreakdown(
      items.map((i) => ({
        category: i.category,
        tracked: i.trackedStudents,
        mastered: i.masteredStudents,
        avgScore: i.avgMasteryScore,
      }))
    );

    return {
      masteryThreshold,
      overallMasteryRate:
        totalTracked > 0 ? round((totalMastered / totalTracked) * 100, 1) : 0,
      skillBreakdown,
      items,
    };
  },

  /** 3. Phân phối điểm số (Grade bands, Histogram 0-10, Score Trend, Per-Exam breakdown) */
  async getScoreDistribution(
    requester: { userId: number; roleId: number },
    query: ScoreDistributionQueryDTO
  ): Promise<ScoreDistributionResponseDTO> {
    const scope = await resolveAnalyticsScope(requester, query);
    const rows = await AnalyticsModel.getScoreHistoryRows(scope, query);

    const totalSubmissions = rows.length;
    const distinctStudents = new Set(rows.map((r) => r.student_id)).size;

    const scores = rows.map((r) => Number(r.score)).sort((a, b) => a - b);
    const sumScores = scores.reduce((acc, s) => acc + s, 0);
    const averageScore = totalSubmissions > 0 ? round(sumScores / totalSubmissions, 2) : 0;
    const highestScore = totalSubmissions > 0 ? scores[scores.length - 1] : 0;
    const lowestScore = totalSubmissions > 0 ? scores[0] : 0;

    let medianScore = 0;
    if (totalSubmissions > 0) {
      const mid = Math.floor(totalSubmissions / 2);
      medianScore =
        totalSubmissions % 2 !== 0
          ? scores[mid]
          : round((scores[mid - 1] + scores[mid]) / 2, 2);
    }

    const passedCount = rows.filter((r) => Number(r.score) >= Number(r.passing_score)).length;
    const passRate =
      totalSubmissions > 0 ? round((passedCount / totalSubmissions) * 100, 1) : 0;

    // 4 nhóm học lực chuẩn
    let excellent = 0;
    let good = 0;
    let average = 0;
    let weak = 0;

    for (const s of scores) {
      if (s >= 8.0) excellent++;
      else if (s >= 6.5) good++;
      else if (s >= 5.0) average++;
      else weak++;
    }

    const pct = (count: number) =>
      totalSubmissions > 0 ? round((count / totalSubmissions) * 100, 1) : 0;

    // Histogram 10 khoảng: [0,1), [1,2), ..., [9,10]
    const histogram: ScoreHistogramBucketDTO[] = Array.from({ length: 10 }, (_, idx) => {
      const min = idx;
      const max = idx + 1;
      const count = scores.filter((s) =>
        idx === 9 ? s >= min && s <= max : s >= min && s < max
      ).length;
      return {
        range: `${min}-${max}`,
        min,
        max,
        count,
        percentage: pct(count),
      };
    });

    // Xu hướng điểm theo ngày
    const trendMap = new Map<string, { count: number; sum: number }>();
    const examMap = new Map<
      number,
      { examTitle: string; examType: string; count: number; sum: number; passed: number }
    >();

    for (const r of rows) {
      const dateKey = new Date(r.submitted_at).toISOString().slice(0, 10);
      const t = trendMap.get(dateKey) ?? { count: 0, sum: 0 };
      t.count += 1;
      t.sum += Number(r.score);
      trendMap.set(dateKey, t);

      const e = examMap.get(r.exam_id) ?? {
        examTitle: r.exam_title,
        examType: r.exam_type,
        count: 0,
        sum: 0,
        passed: 0,
      };
      e.count += 1;
      e.sum += Number(r.score);
      if (Number(r.score) >= Number(r.passing_score)) e.passed += 1;
      examMap.set(r.exam_id, e);
    }

    const scoreTrend = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        submissionCount: val.count,
        averageScore: round(val.sum / val.count, 2),
      }));

    const byExam = Array.from(examMap.entries()).map(([examId, val]) => ({
      examId,
      examTitle: val.examTitle,
      examType: val.examType,
      submissions: val.count,
      averageScore: round(val.sum / val.count, 2),
      passRate: round((val.passed / val.count) * 100, 1),
    }));

    return {
      summary: {
        totalSubmissions,
        distinctStudents,
        averageScore,
        highestScore,
        lowestScore,
        medianScore,
        passRate,
      },
      gradeBands: {
        excellent: { label: 'Giỏi (8.0 - 10)', minScore: 8.0, maxScore: 10.0, count: excellent, percentage: pct(excellent) },
        good: { label: 'Khá (6.5 - 7.9)', minScore: 6.5, maxScore: 7.9, count: good, percentage: pct(good) },
        average: { label: 'Trung bình (5.0 - 6.4)', minScore: 5.0, maxScore: 6.4, count: average, percentage: pct(average) },
        weak: { label: 'Yếu (< 5.0)', minScore: 0, maxScore: 4.9, count: weak, percentage: pct(weak) },
      },
      histogram,
      scoreTrend,
      byExam,
    };
  },

  /** 4. Bảng điều khiển lỗ hổng kiến thức (Knowledge Gap Dashboard) */
  async getKnowledgeGaps(
    requester: { userId: number; roleId: number },
    query: KnowledgeGapsQueryDTO
  ): Promise<KnowledgeGapsResponseDTO> {
    const scope = await resolveAnalyticsScope(requester, query);
    const masteryThreshold = await AnalyticsModel.getMasteryThreshold();

    let classNameFilter: string | null = null;
    if (query.classId !== undefined) {
      const cls = await AnalyticsModel.getClassroomOwner(query.classId);
      classNameFilter = cls?.name ?? null;
    }

    const rows = await AnalyticsModel.getKnowledgeGapRows(scope, query, masteryThreshold);

    const minFailRate = query.minFailRate !== undefined ? Number(query.minFailRate) : 0;
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));

    const summaryByCategory: Record<string, number> = {};
    const items: KnowledgeGapItemDTO[] = [];

    for (const r of rows) {
      const affectedCount = Number(r.affected_student_count ?? 0);
      const totalStudents = Number(r.total_students ?? 0);
      const trackedStudents = Number(r.tracked_students ?? 0);
      const denominator = totalStudents > 0 ? totalStudents : trackedStudents;
      const failRate = denominator > 0 ? round((affectedCount / denominator) * 100, 1) : 0;

      if (failRate < minFailRate) continue;

      const avgScore = Number(r.avg_mastery_score ?? 0);
      const severity: 'HIGH' | 'MEDIUM' | 'LOW' =
        failRate >= 30 ? 'HIGH' : failRate >= 15 ? 'MEDIUM' : 'LOW';

      const catKey = r.category || 'OTHER';
      summaryByCategory[catKey] = (summaryByCategory[catKey] || 0) + 1;

      items.push({
        kcId: Number(r.kc_id),
        kcCode: r.kc_code,
        kcName: r.kc_name,
        category: r.category,
        unitId: Number(r.unit_id),
        unitNumber: r.unit_number !== null ? Number(r.unit_number) : null,
        unitTitle: r.unit_title ?? null,
        classId: query.classId ?? null,
        className: classNameFilter,
        affectedStudentCount: affectedCount,
        totalStudents: denominator,
        failRate,
        avgMasteryScore: round(avgScore, 4),
        avgMasteryPercent: round(avgScore * 100, 1),
        severity,
        recommendation: buildRecommendation(r.category, r.kc_name, failRate),
        affectedStudents: Array.isArray(r.affected_students) ? r.affected_students : [],
      });
    }

    items.sort((a, b) => b.failRate - a.failRate || b.affectedStudentCount - a.affectedStudentCount);

    return {
      masteryThreshold,
      totalGaps: items.length,
      summaryByCategory,
      items: items.slice(0, limit),
    };
  },

  /** 5. Chi tiết Knowledge Tracing & lỗ hổng kiến thức của 1 học sinh */
  async getStudentAnalytics(
    requester: { userId: number; roleId: number },
    targetStudentId: number
  ): Promise<StudentAnalyticsResponseDTO> {
    if (requester.roleId === STUDENT_ROLE_ID && requester.userId !== targetStudentId) {
      throw new Error('FORBIDDEN_STUDENT_ANALYTICS');
    }

    if (requester.roleId === PARENT_ROLE_ID) {
      const isLinked = await AnalyticsModel.isParentLinkedToStudent(
        requester.userId,
        targetStudentId
      );
      if (!isLinked) {
        throw new Error('FORBIDDEN_STUDENT_ANALYTICS');
      }
    }

    const [masteryThreshold, data] = await Promise.all([
      AnalyticsModel.getMasteryThreshold(),
      AnalyticsModel.getStudentAnalyticsData(targetStudentId),
    ]);

    if (!data.student || data.student.role_id !== STUDENT_ROLE_ID) {
      throw new Error('STUDENT_NOT_FOUND');
    }

    if (
      requester.roleId === TEACHER_ROLE_ID &&
      data.student.teacher_id !== requester.userId
    ) {
      throw new Error('FORBIDDEN_STUDENT_ANALYTICS');
    }

    const totalLessons = Number(data.lessonStats.total_lessons ?? 0);
    const completedLessons = Number(data.lessonStats.completed_lessons ?? 0);

    const unitProgress = (data.unitProgressRows || []).map((u: any) => {
      const total = Number(u.total_lessons ?? 0);
      const completed = Number(u.completed_lessons ?? 0);
      const isCompleted = total > 0 && completed >= total;
      return {
        unitId: Number(u.unit_id),
        unitNumber: Number(u.unit_number),
        unitTitle: u.unit_title,
        totalLessons: total,
        completedLessons: completed,
        progressPercent: total > 0 ? round((completed / total) * 100, 1) : 0,
        isCompleted,
      };
    });
    const totalUnits = unitProgress.length;
    const completedUnits = unitProgress.filter((u: any) => u.isCompleted).length;

    const kcMasteries: StudentKcDetailDTO[] = data.kcRows.map((r: any) => {
      const score = Number(r.mastery_score ?? 0);
      return {
        kcId: Number(r.kc_id),
        kcCode: r.kc_code,
        kcName: r.kc_name,
        category: r.category,
        unitId: Number(r.unit_id),
        unitNumber: r.unit_number !== null ? Number(r.unit_number) : null,
        unitTitle: r.unit_title ?? null,
        masteryScore: round(score, 4),
        masteryPercent: round(score * 100, 1),
        priorityLevel: Number(r.priority_level ?? 0),
        status: r.status ?? null,
        isGap: score < masteryThreshold,
        updatedAt: r.updated_at ?? null,
      };
    });

    const knowledgeGaps = kcMasteries.filter((k) => k.isGap);

    const overallKcMastery =
      kcMasteries.length > 0
        ? kcMasteries.reduce((sum, k) => sum + k.masteryScore, 0) / kcMasteries.length
        : 0;

    const skillBreakdown = buildSkillBreakdown(
      kcMasteries.map((k) => ({
        category: k.category,
        tracked: 1,
        mastered: k.isGap ? 0 : 1,
        avgScore: k.masteryScore,
      }))
    );

    return {
      student: {
        id: Number(data.student.id),
        fullName: data.student.full_name,
        email: data.student.email ?? null,
        classroomId: data.student.classroom_id ?? null,
        classroomName: data.student.classroom_name ?? null,
        schoolYear: data.student.school_year ?? null,
      },
      summary: {
        averageScore: Number(data.examSummary.average_score ?? 0),
        totalExamsTaken: Number(data.examSummary.total_exams_taken ?? 0),
        highestScore: Number(data.examSummary.highest_score ?? 0),
        completedLessons,
        totalLessons,
        completedUnits,
        totalUnits,
        lessonCompletionRate:
          totalLessons > 0 ? round((completedLessons / totalLessons) * 100, 1) : 0,
        overallKcMasteryPercent: round(overallKcMastery * 100, 1),
        masteryThreshold,
      },
      unitProgress,
      skillBreakdown,
      kcMasteries,
      knowledgeGaps,
      recentExams: data.recentExams.map((e: any) => ({
        examHistoryId: Number(e.exam_history_id),
        examId: Number(e.exam_id),
        examTitle: e.exam_title,
        examType: e.exam_type,
        score: Number(e.score),
        totalCorrect: Number(e.total_correct ?? 0),
        totalWrong: Number(e.total_wrong ?? 0),
        timeSpentSeconds: Number(e.time_spent_seconds ?? 0),
        submittedAt: e.submitted_at,
      })),
    };
  },
};
