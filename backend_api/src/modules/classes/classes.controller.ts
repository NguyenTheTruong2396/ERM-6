import { Request, Response } from 'express';
import { ClassesService } from './classes.service';
import {
  AssignTeacherDTO,
  CreateClassDTO,
  ManageClassStudentsDTO,
  UpdateClassDTO,
} from './classes.dto';

function handleClassError(res: Response, error: any, defaultStatus = 400) {
  if (error.message === 'CLASS_NOT_FOUND') {
    return res.status(404).json({ success: false, message: 'Không tìm thấy lớp học!' });
  }
  if (error.message === 'USER_NOT_FOUND') {
    return res.status(404).json({ success: false, message: 'User not found!' });
  }
  if (error.message === 'STUDENT_NO_CLASS') {
    return res.status(404).json({ success: false, message: 'Học sinh hiện chưa được xếp vào lớp nào!' });
  }
  if (error.message === 'STUDENT_NOT_IN_CLASS') {
    return res.status(404).json({ success: false, message: 'Học sinh không thuộc lớp học này!' });
  }
  if (error.message === 'FORBIDDEN_CLASS_ACCESS') {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền truy cập hoặc chỉnh sửa lớp học này!',
    });
  }
  return res.status(defaultStatus).json({ success: false, message: error.message });
}

export const ClassesController = {
  // GET /api/classes
  async getAllClasses(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const { page, limit, search, schoolYear, grade, teacherId } = req.query;
      const data = await ClassesService.getAllClasses(user, {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        search: search ? String(search) : undefined,
        schoolYear: schoolYear ? String(schoolYear) : undefined,
        grade: grade !== undefined && grade !== '' ? Number(grade) : undefined,
        teacherId: teacherId !== undefined && teacherId !== '' ? Number(teacherId) : undefined,
      });

      return res.status(200).json({
        success: true,
        message: 'Get classrooms list successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // GET /api/classes/my-classes (Teacher)
  async getMyTeacherClasses(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const { page, limit, search, schoolYear, grade } = req.query;
      const data = await ClassesService.getAllClasses(
        { userId: user.userId, roleId: 2 },
        {
          page: page ? Number(page) : undefined,
          limit: limit ? Number(limit) : undefined,
          search: search ? String(search) : undefined,
          schoolYear: schoolYear ? String(schoolYear) : undefined,
          grade: grade !== undefined && grade !== '' ? Number(grade) : undefined,
        }
      );

      return res.status(200).json({
        success: true,
        message: 'Get assigned classrooms successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // GET /api/classes/my-class (Student)
  async getMyStudentClass(req: Request, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const data = await ClassesService.getMyStudentClass(userId);
      return res.status(200).json({
        success: true,
        message: 'Get student classroom successful!',
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },

  // GET /api/classes/teachers (Admin)
  async getAvailableTeachers(_req: Request, res: Response) {
    try {
      const data = await ClassesService.getAvailableTeachers();
      return res.status(200).json({
        success: true,
        message: 'Get teachers list successful!',
        data,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // GET /api/classes/:id
  async getClassById(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const classId = Number(req.params.id);
      if (!Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID!' });
      }

      const data = await ClassesService.getClassDetail(classId, user);
      return res.status(200).json({
        success: true,
        message: 'Get classroom detail successful!',
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error, 500);
    }
  },

  // GET /api/classes/:id/students
  async getClassStudents(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const classId = Number(req.params.id);
      if (!Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID!' });
      }

      const { page, limit, search, isActive } = req.query;
      const data = await ClassesService.getClassStudents(classId, user, {
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
        search: search ? String(search) : undefined,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      });

      return res.status(200).json({
        success: true,
        message: 'Get classroom students successful!',
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error, 500);
    }
  },

  // POST /api/classes
  async createClass(req: Request, res: Response) {
    try {
      const dto: CreateClassDTO = req.body;
      const data = await ClassesService.createClass(dto);
      return res.status(201).json({
        success: true,
        message: 'Classroom created successfully!',
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },

  // PUT / PATCH /api/classes/:id
  async updateClass(req: Request, res: Response) {
    try {
      const classId = Number(req.params.id);
      if (!Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID!' });
      }

      const dto: UpdateClassDTO = req.body;
      const data = await ClassesService.updateClass(classId, dto);
      return res.status(200).json({
        success: true,
        message: 'Classroom updated successfully!',
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },

  // PATCH /api/classes/:id/assign-teacher
  async assignTeacher(req: Request, res: Response) {
    try {
      const classId = Number(req.params.id);
      if (!Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID!' });
      }

      const dto: AssignTeacherDTO = req.body;
      const data = await ClassesService.assignTeacher(classId, dto);
      return res.status(200).json({
        success: true,
        message: 'Teacher assigned to classroom successfully!',
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },

  // POST /api/classes/:id/students
  async addStudents(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const classId = Number(req.params.id);
      if (!Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID!' });
      }

      const dto: ManageClassStudentsDTO = req.body;
      const data = await ClassesService.addStudentsToClass(classId, user, dto);
      return res.status(200).json({
        success: true,
        message: `Đã thêm ${data.addedCount} học sinh vào lớp học!`,
        data,
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },

  // DELETE /api/classes/:id/students/:studentId
  async removeStudent(req: Request, res: Response) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ success: false, message: 'Unauthorized!' });

      const classId = Number(req.params.id);
      const studentId = Number(req.params.studentId);
      if (
        !Number.isInteger(classId) ||
        classId <= 0 ||
        !Number.isInteger(studentId) ||
        studentId <= 0
      ) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID or student ID!' });
      }

      await ClassesService.removeStudentFromClass(classId, studentId, user);
      return res.status(200).json({
        success: true,
        message: 'Đã gỡ học sinh khỏi lớp học!',
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },

  // DELETE /api/classes/:id
  async deleteClass(req: Request, res: Response) {
    try {
      const classId = Number(req.params.id);
      if (!Number.isInteger(classId) || classId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid classroom ID!' });
      }

      await ClassesService.deleteClass(classId);
      return res.status(200).json({
        success: true,
        message: 'Classroom deleted successfully!',
      });
    } catch (error: any) {
      return handleClassError(res, error);
    }
  },
};
