import { Request, Response } from 'express';
import { AnalyticsService } from './analytics.service';

function parseOptionalInt(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : undefined;
}

function handleAnalyticsError(res: Response, error: any) {
  if (error.message === 'CLASS_NOT_FOUND') {
    return res.status(404).json({ success: false, message: 'Không tìm thấy lớp học!' });
  }
  if (error.message === 'STUDENT_NOT_FOUND') {
    return res.status(404).json({ success: false, message: 'Không tìm thấy học sinh!' });
  }
  if (
    error.message === 'FORBIDDEN_CLASS_ACCESS' ||
    error.message === 'FORBIDDEN_STUDENT_ANALYTICS'
  ) {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền xem dữ liệu phân tích này!',
    });
  }
  return res.status(500).json({ success: false, message: error.message });
}

export const AnalyticsController = {
  // GET /api/analytics/overview
  async getOverview(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await AnalyticsService.getOverview(user, {
        classId: parseOptionalInt(req.query.classId),
        schoolYear: req.query.schoolYear ? String(req.query.schoolYear) : undefined,
        unitId: parseOptionalInt(req.query.unitId),
      });

      return res.status(200).json({
        success: true,
        message: 'Get analytics overview successful!',
        data,
      });
    } catch (error: any) {
      return handleAnalyticsError(res, error);
    }
  },

  // GET /api/analytics/kc-mastery
  async getKcMastery(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await AnalyticsService.getKcMastery(user, {
        classId: parseOptionalInt(req.query.classId),
        schoolYear: req.query.schoolYear ? String(req.query.schoolYear) : undefined,
        unitId: parseOptionalInt(req.query.unitId),
        category: req.query.category ? String(req.query.category) : undefined,
        studentId: parseOptionalInt(req.query.studentId),
        search: req.query.search ? String(req.query.search) : undefined,
      });

      return res.status(200).json({
        success: true,
        message: 'Get knowledge component mastery successful!',
        data,
      });
    } catch (error: any) {
      return handleAnalyticsError(res, error);
    }
  },

  // GET /api/analytics/score-distribution
  async getScoreDistribution(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await AnalyticsService.getScoreDistribution(user, {
        classId: parseOptionalInt(req.query.classId),
        schoolYear: req.query.schoolYear ? String(req.query.schoolYear) : undefined,
        examId: parseOptionalInt(req.query.examId),
        unitId: parseOptionalInt(req.query.unitId),
        fromDate: req.query.fromDate ? String(req.query.fromDate) : undefined,
        toDate: req.query.toDate ? String(req.query.toDate) : undefined,
      });

      return res.status(200).json({
        success: true,
        message: 'Get score distribution successful!',
        data,
      });
    } catch (error: any) {
      return handleAnalyticsError(res, error);
    }
  },

  // GET /api/analytics/knowledge-gaps
  async getKnowledgeGaps(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const minFailRate =
        req.query.minFailRate !== undefined && req.query.minFailRate !== ''
          ? Number(req.query.minFailRate)
          : undefined;

      const data = await AnalyticsService.getKnowledgeGaps(user, {
        classId: parseOptionalInt(req.query.classId),
        schoolYear: req.query.schoolYear ? String(req.query.schoolYear) : undefined,
        unitId: parseOptionalInt(req.query.unitId),
        category: req.query.category ? String(req.query.category) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        minFailRate: minFailRate !== undefined && !Number.isNaN(minFailRate) ? minFailRate : undefined,
        limit: parseOptionalInt(req.query.limit),
      });

      return res.status(200).json({
        success: true,
        message: 'Get knowledge gaps dashboard successful!',
        data,
      });
    } catch (error: any) {
      return handleAnalyticsError(res, error);
    }
  },

  // GET /api/analytics/my-knowledge (Student)
  async getMyKnowledge(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await AnalyticsService.getStudentAnalytics(user, user.userId);
      return res.status(200).json({
        success: true,
        message: 'Get personal knowledge analytics successful!',
        data,
      });
    } catch (error: any) {
      return handleAnalyticsError(res, error);
    }
  },

  // GET /api/analytics/students/:studentId
  async getStudentAnalytics(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const studentId = Number(req.params.studentId);
      if (!Number.isInteger(studentId) || studentId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid student ID!' });
      }

      const data = await AnalyticsService.getStudentAnalytics(user, studentId);
      return res.status(200).json({
        success: true,
        message: 'Get student knowledge analytics successful!',
        data,
      });
    } catch (error: any) {
      return handleAnalyticsError(res, error);
    }
  },
};
