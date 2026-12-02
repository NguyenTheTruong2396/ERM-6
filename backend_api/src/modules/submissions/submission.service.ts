import { SubmissionModel } from './submission.model';
import { AiService } from '../ai/ai.service';
import {WeakKnowledgeInput} from '../ai/ai.dto';
import * as SpeechAiModule from '../speech-ai/speech_ai.service';
import {
  GradedQuestionDetailDto,
  RoadmapRecommendationItemDto,
  SavedRoadmapEntryDto,
  SubmissionHistorySummaryDto,
  SubmissionResultResponseDto,
  SubmitExamRequestDto,
} from './submission.dto';

export const SubmissionService = {
  /**
   * 1. Nộp bài -> Chấm điểm -> Lưu exam_history -> Gọi Qwen 3.0 sinh lộ trình -> Lưu ai_management.roadmap
   */
  async submitExam(
    studentId: number,
    payload: SubmitExamRequestDto,
  ): Promise<SubmissionResultResponseDto> {
    const examData = await SubmissionModel.getExamWithQuestionsForGrading(payload.examId);
    if (!examData) {
      throw new Error('EXAM_NOT_FOUND');
    }

    const answerMap = new Map<number, (typeof payload.answers)[number]>();
    for (const ans of payload.answers || []) {
      answerMap.set(Number(ans.questionId), ans);
    }

    let totalCorrect = 0;
    let totalWrong = 0;
    let totalPointsEarned = 0;
    let totalMaxPoints = 0;

    const details: GradedQuestionDetailDto[] = [];

    const kcStatsMap = new Map<
      number,
      {
        kcId: number;
        kcCode: string;
        kcName: string;
        skill: string;
        totalQuestions: number;
        correctQuestions: number;
        wrongContents: string[];
      }
    >();

    for (const q of examData.questions) {
      const maxPoint = Number(q.point);
      totalMaxPoints += maxPoint;

      const userAns = answerMap.get(q.question_id);
      const isSpeakingQuestion =
        q.skill?.toUpperCase() === 'SPEAKING' || q.question_type?.toUpperCase() === 'SPEAKING';

      let isCorrect = false;
      let pointEarned = 0;
      let selectedOptionId: number | null = null;
      let selectedOptionText: string | null = null;
      let correctOptionId: number | null = null;
      let correctOptionText: string | null = null;
      let speakingScore: number | null = null;
      let speakingFeedback: string | null = null;

      if (isSpeakingQuestion) {
        const spokenText = userAns?.spokenText?.trim() || null;
        const audioUrl = userAns?.audioUrl || null;

        if (spokenText || audioUrl) {
          const speechService: any =
            (SpeechAiModule as any).SpeechAiService ||
            (SpeechAiModule as any).default ||
            SpeechAiModule;

          if (typeof speechService?.evaluatePronunciation !== 'function') {
            throw new Error('SPEECH_AI_SERVICE_UNAVAILABLE');
          }

          const evalRes = await speechService.evaluatePronunciation({
            targetText: q.content,
            spokenText,
            audioUrl,
          });

          speakingScore = Number(evalRes.score);
          speakingFeedback = evalRes.feedback ?? null;
          isCorrect = Boolean(evalRes.isPassed ?? speakingScore >= 70);
          pointEarned = isCorrect
            ? maxPoint
            : Number(((speakingScore / 100) * maxPoint).toFixed(2));
        }
      } else {
        const options = q.options || [];
        const correctOpt = options.find((o) => o.isCorrect === true) || null;
        selectedOptionId = userAns?.selectedOptionId ?? null;
        const selectedOpt =
          selectedOptionId !== null
            ? options.find((o) => o.id === selectedOptionId) || null
            : null;

        correctOptionId = correctOpt ? correctOpt.id : null;
        correctOptionText = correctOpt ? correctOpt.optionText : null;
        selectedOptionText = selectedOpt ? selectedOpt.optionText : null;

        isCorrect =
          correctOpt !== null && selectedOpt !== null && correctOpt.id === selectedOpt.id;
        pointEarned = isCorrect ? maxPoint : 0;
      }

      if (isCorrect) {
        totalCorrect++;
      } else {
        totalWrong++;
      }
      totalPointsEarned += pointEarned;

      details.push({
        orderNumber: Number(q.order_number),
        questionId: q.question_id,
        kcId: q.kc_id,
        skill: q.skill,
        questionType: q.question_type,
        content: q.content,
        selectedOptionId,
        selectedOptionText,
        correctOptionId,
        correctOptionText,
        spokenText: userAns?.spokenText ?? null,
        speakingScore,
        speakingFeedback,
        isCorrect,
        pointEarned,
        maxPoint,
        explanation: q.explanation,
      });

      if (q.kc_id) {
        if (!kcStatsMap.has(q.kc_id)) {
          kcStatsMap.set(q.kc_id, {
            kcId: q.kc_id,
            kcCode: q.kc_code || '',
            kcName: q.kc_name || '',
            skill: q.skill,
            totalQuestions: 0,
            correctQuestions: 0,
            wrongContents: [],
          });
        }
        const stat = kcStatsMap.get(q.kc_id)!;
        stat.totalQuestions += 1;
        if (isCorrect) {
          stat.correctQuestions += 1;
        } else {
          stat.wrongContents.push(q.content);
        }
      }
    }

    const score =
      totalMaxPoints > 0 ? Number(((totalPointsEarned / totalMaxPoints) * 10).toFixed(2)) : 0;
    const passingScore = Number(examData.exam.passing_score);

    // 1. Lưu kết quả chấm bài vào exam_management.exam_history
    const savedHistory = await SubmissionModel.insertExamHistory({
      studentId,
      examId: payload.examId,
      score,
      timeSpentSeconds: Math.max(0, Math.round(payload.timeSpentSeconds)),
      totalCorrect,
      totalWrong,
      details,
    });

    // 2. Gửi các đơn vị kiến thức còn yếu (< 80%) sang Qwen 3.0 để tạo lộ trình học tập
    const weakInputs: WeakKnowledgeInput[] = [];
    for (const stat of kcStatsMap.values()) {
      const masteryScore = Number(
        ((stat.correctQuestions / stat.totalQuestions) * 100).toFixed(2),
      );
      if (masteryScore < 80) {
        weakInputs.push({
          kcId: stat.kcId,
          kcCode: stat.kcCode,
          kcName: stat.kcName,
          skill: stat.skill,
          masteryScore,
          wrongExamples: stat.wrongContents,
        });
      }
    }

    const aiPlaylistsByKc = await AiService.generateLearningRoadmap(weakInputs);

    // 3. Lưu kết quả lộ trình vào ai_management.roadmap
    const savedRoadmap: SavedRoadmapEntryDto[] = [];
    for (const stat of kcStatsMap.values()) {
      const masteryScore = Number(
        ((stat.correctQuestions / stat.totalQuestions) * 100).toFixed(2),
      );
      const isWeak = masteryScore < 80;
      const priorityLevel = masteryScore < 40 ? 1 : masteryScore < 70 ? 2 : 3;
      const status = isWeak ? 'IN_PROGRESS' : 'COMPLETED';
      const playlist: RoadmapRecommendationItemDto[] = Array.isArray(
        aiPlaylistsByKc[String(stat.kcId)],
      )
        ? aiPlaylistsByKc[String(stat.kcId)]
        : [];

      const row = await SubmissionModel.upsertRoadmapItem({
        studentId,
        kcId: stat.kcId,
        priorityLevel,
        masteryScore,
        status,
        recommendationPlaylist: playlist,
      });

      savedRoadmap.push({
        id: row.id,
        studentId: row.student_id,
        kcId: row.kc_id,
        priorityLevel: Number(row.priority_level),
        masteryScore: Number(row.mastery_score),
        status: row.status,
        recommendationPlaylist: row.recommendation_playlist || [],
        updatedAt: row.updated_at,
      });
    }

    return {
      historyId: savedHistory.id,
      examId: payload.examId,
      title: examData.exam.title,
      score,
      passingScore,
      isPassed: score >= passingScore,
      totalQuestions: examData.questions.length,
      totalCorrect,
      totalWrong,
      timeSpentSeconds: savedHistory.time_spent_seconds,
      submittedAt: savedHistory.submitted_at,
      details,
      savedRoadmap,
    };
  },

  /** 2. Lấy danh sách lịch sử nộp bài */
  async getSubmissionHistory(studentId: number): Promise<SubmissionHistorySummaryDto[]> {
    const rows = await SubmissionModel.findHistoryByStudent(studentId);
    return rows.map((r) => ({
      historyId: r.history_id,
      examId: r.exam_id,
      title: r.title,
      examType: r.exam_type,
      score: Number(r.score),
      totalCorrect: Number(r.total_correct),
      totalWrong: Number(r.total_wrong),
      timeSpentSeconds: Number(r.time_spent_seconds),
      submittedAt: r.submitted_at,
    }));
  },

  /** 3. Lấy chi tiết 1 bài nộp */
  async getSubmissionDetail(
    studentId: number,
    historyId: number,
  ): Promise<Omit<SubmissionResultResponseDto, 'savedRoadmap'>> {
    const row = await SubmissionModel.findHistoryDetail(historyId, studentId);
    if (!row) {
      throw new Error('HISTORY_NOT_FOUND');
    }

    const score = Number(row.score_num);
    const passingScore = Number(row.passing_score_num);

    return {
      historyId: row.id,
      examId: row.exam_id,
      title: row.title,
      score,
      passingScore,
      isPassed: score >= passingScore,
      totalQuestions: Number(row.total_questions),
      totalCorrect: Number(row.total_correct),
      totalWrong: Number(row.total_wrong),
      timeSpentSeconds: Number(row.time_spent_seconds),
      submittedAt: row.submitted_at,
      details: row.details || [],
    };
  },
};