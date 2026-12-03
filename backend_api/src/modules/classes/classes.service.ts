import { UsersModel } from '../users/users.model';
import { ClassesModel } from './classes.model';
import {
  AssignTeacherDTO,
  ClassDetailResponseDTO,
  ClassListQueryDTO,
  ClassroomResponseDTO,
  ClassStudentQueryDTO,
  CreateClassDTO,
  ManageClassStudentsDTO,
  TeacherAssignmentSummaryDTO,
  toClassroomDTO,
  toClassStudentDTO,
  toTeacherAssignmentSummaryDTO,
  UpdateClassDTO,
} from './classes.dto';

const ADMIN_ROLE_ID = 1;
const TEACHER_ROLE_ID = 2;
const STUDENT_ROLE_ID = 3;

async function validateActiveTeacher(teacherId: number): Promise<void> {
  if (!Number.isInteger(teacherId) || teacherId <= 0) {
    throw new Error('teacherId không hợp lệ!');
  }

  const teacher = await UsersModel.findById(teacherId);
  if (!teacher) {
    throw new Error('Không tìm thấy tài khoản giáo viên!');
  }
  if (teacher.role_id !== TEACHER_ROLE_ID) {
    throw new Error('Tài khoản được chọn không phải vai trò Giáo viên (roleId = 2)!');
  }
  if (!teacher.is_active) {
    throw new Error('Tài khoản giáo viên này hiện đang bị khóa!');
  }
}

async function validateStudentIds(studentIds: number[]): Promise<number[]> {
  const uniqueIds = Array.from(new Set(studentIds.map(Number))).filter(
    (id) => Number.isInteger(id) && id > 0
  );

  if (uniqueIds.length === 0) {
    throw new Error('Vui lòng cung cấp danh sách studentIds hợp lệ!');
  }

  const foundUsers = await ClassesModel.findUsersByIds(uniqueIds);
  if (foundUsers.length !== uniqueIds.length) {
    throw new Error('Một hoặc nhiều học sinh không tồn tại trong hệ thống!');
  }

  const invalidRole = foundUsers.find((u) => u.role_id !== STUDENT_ROLE_ID);
  if (invalidRole) {
    throw new Error(`Tài khoản ID ${invalidRole.id} không phải vai trò Học sinh (roleId = 3)!`);
  }

  return uniqueIds;
}

export const ClassesService = {
  async getAllClasses(
    requester: { userId: number; roleId: number },
    query: ClassListQueryDTO
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

    // Giáo viên chỉ được xem các lớp do chính mình phụ trách
    const effectiveTeacherId =
      requester.roleId === TEACHER_ROLE_ID ? requester.userId : query.teacherId;

    const { rows, total } = await ClassesModel.findAllWithFilter({
      page,
      limit,
      search: query.search?.trim(),
      schoolYear: query.schoolYear?.trim(),
      grade: query.grade,
      teacherId: effectiveTeacherId,
    });

    return {
      items: rows.map(toClassroomDTO),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async getMyStudentClass(studentUserId: number): Promise<ClassDetailResponseDTO> {
    const student = await UsersModel.findById(studentUserId);
    if (!student) throw new Error('USER_NOT_FOUND');
    if (student.role_id !== STUDENT_ROLE_ID) {
      throw new Error('Chỉ tài khoản Học sinh mới có thể xem lớp học cá nhân!');
    }
    if (!student.classroom_id) {
      throw new Error('STUDENT_NO_CLASS');
    }

    const classroom = await ClassesModel.findById(student.classroom_id);
    if (!classroom) {
      throw new Error('CLASS_NOT_FOUND');
    }

    const { rows: students } = await ClassesModel.findStudentsByClassId(classroom.id);
    return {
      ...toClassroomDTO(classroom),
      students: students.map(toClassStudentDTO),
    };
  },

  async getAvailableTeachers(): Promise<TeacherAssignmentSummaryDTO[]> {
    const rows = await ClassesModel.findTeachersWithClassCount();
    return rows.map(toTeacherAssignmentSummaryDTO);
  },

  async getClassDetail(
    classId: number,
    requester: { userId: number; roleId: number }
  ): Promise<ClassDetailResponseDTO> {
    const classroom = await ClassesModel.findById(classId);
    if (!classroom) throw new Error('CLASS_NOT_FOUND');

    if (
      requester.roleId === TEACHER_ROLE_ID &&
      classroom.teacher_id !== requester.userId
    ) {
      throw new Error('FORBIDDEN_CLASS_ACCESS');
    }

    const { rows: students } = await ClassesModel.findStudentsByClassId(classId);
    return {
      ...toClassroomDTO(classroom),
      students: students.map(toClassStudentDTO),
    };
  },

  async getClassStudents(
    classId: number,
    requester: { userId: number; roleId: number },
    query: ClassStudentQueryDTO
  ) {
    const classroom = await ClassesModel.findById(classId);
    if (!classroom) throw new Error('CLASS_NOT_FOUND');

    if (
      requester.roleId === TEACHER_ROLE_ID &&
      classroom.teacher_id !== requester.userId
    ) {
      throw new Error('FORBIDDEN_CLASS_ACCESS');
    }

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    const { rows, total } = await ClassesModel.findStudentsByClassId(classId, {
      page,
      limit,
      search: query.search?.trim(),
      isActive: query.isActive,
    });

    return {
      classroom: toClassroomDTO(classroom),
      items: rows.map(toClassStudentDTO),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async createClass(dto: CreateClassDTO): Promise<ClassroomResponseDTO> {
    const cleanName = dto.name ? String(dto.name).trim() : '';
    if (!cleanName) {
      throw new Error('Tên lớp học không được để trống!');
    }

    const cleanSchoolYear = dto.schoolYear ? String(dto.schoolYear).trim() : '';
    if (!cleanSchoolYear) {
      throw new Error('Năm học (schoolYear) không được để trống!');
    }

    const grade = dto.grade !== undefined ? Number(dto.grade) : 6;
    if (!Number.isInteger(grade) || grade < 1 || grade > 12) {
      throw new Error('Khối lớp (grade) phải là số nguyên từ 1 đến 12!');
    }

    const teacherId = Number(dto.teacherId);
    await validateActiveTeacher(teacherId);

    const existing = await ClassesModel.findByNameAndSchoolYear(cleanName, cleanSchoolYear);
    if (existing) {
      throw new Error(`Lớp "${cleanName}" trong năm học "${cleanSchoolYear}" đã tồn tại!`);
    }

    let validStudentIds: number[] | undefined;
    if (Array.isArray(dto.studentIds) && dto.studentIds.length > 0) {
      validStudentIds = await validateStudentIds(dto.studentIds);
    }

    const created = await ClassesModel.createClassroom({
      name: cleanName,
      grade,
      schoolYear: cleanSchoolYear,
      teacherId,
      studentIds: validStudentIds,
    });

    return toClassroomDTO(created);
  },

  async updateClass(classId: number, dto: UpdateClassDTO): Promise<ClassroomResponseDTO> {
    const existing = await ClassesModel.findById(classId);
    if (!existing) throw new Error('CLASS_NOT_FOUND');

    const nextName = dto.name !== undefined ? String(dto.name).trim() : existing.name;
    if (!nextName) {
      throw new Error('Tên lớp học không được để trống!');
    }

    const nextSchoolYear =
      dto.schoolYear !== undefined ? String(dto.schoolYear).trim() : existing.school_year;
    if (!nextSchoolYear) {
      throw new Error('Năm học (schoolYear) không được để trống!');
    }

    let nextGrade: number | undefined;
    if (dto.grade !== undefined) {
      nextGrade = Number(dto.grade);
      if (!Number.isInteger(nextGrade) || nextGrade < 1 || nextGrade > 12) {
        throw new Error('Khối lớp (grade) phải là số nguyên từ 1 đến 12!');
      }
    }

    let nextTeacherId: number | undefined;
    if (dto.teacherId !== undefined) {
      nextTeacherId = Number(dto.teacherId);
      await validateActiveTeacher(nextTeacherId);
    }

    const duplicate = await ClassesModel.findByNameAndSchoolYear(
      nextName,
      nextSchoolYear,
      classId
    );
    if (duplicate) {
      throw new Error(`Lớp "${nextName}" trong năm học "${nextSchoolYear}" đã tồn tại!`);
    }

    const updated = await ClassesModel.updateClassroom(classId, {
      name: dto.name !== undefined ? nextName : undefined,
      grade: nextGrade,
      school_year: dto.schoolYear !== undefined ? nextSchoolYear : undefined,
      teacher_id: nextTeacherId,
    });

    if (!updated) throw new Error('CLASS_NOT_FOUND');
    return toClassroomDTO(updated);
  },

  async assignTeacher(classId: number, dto: AssignTeacherDTO): Promise<ClassroomResponseDTO> {
    const existing = await ClassesModel.findById(classId);
    if (!existing) throw new Error('CLASS_NOT_FOUND');

    const teacherId = Number(dto.teacherId);
    await validateActiveTeacher(teacherId);

    const updated = await ClassesModel.updateClassroom(classId, { teacher_id: teacherId });
    if (!updated) throw new Error('CLASS_NOT_FOUND');
    return toClassroomDTO(updated);
  },

  async addStudentsToClass(
    classId: number,
    requester: { userId: number; roleId: number },
    dto: ManageClassStudentsDTO
  ): Promise<{ classroom: ClassroomResponseDTO; addedCount: number }> {
    const classroom = await ClassesModel.findById(classId);
    if (!classroom) throw new Error('CLASS_NOT_FOUND');

    if (
      requester.roleId !== ADMIN_ROLE_ID &&
      classroom.teacher_id !== requester.userId
    ) {
      throw new Error('FORBIDDEN_CLASS_ACCESS');
    }

    const rawIds: number[] = [];
    if (Array.isArray(dto.studentIds)) rawIds.push(...dto.studentIds);
    if (dto.studentId !== undefined) rawIds.push(dto.studentId);

    const validIds = await validateStudentIds(rawIds);
    const addedCount = await ClassesModel.addStudentsToClass(classId, validIds);
    const refreshed = await ClassesModel.findById(classId);

    return {
      classroom: toClassroomDTO(refreshed!),
      addedCount,
    };
  },

  async removeStudentFromClass(
    classId: number,
    studentId: number,
    requester: { userId: number; roleId: number }
  ): Promise<void> {
    const classroom = await ClassesModel.findById(classId);
    if (!classroom) throw new Error('CLASS_NOT_FOUND');

    if (
      requester.roleId !== ADMIN_ROLE_ID &&
      classroom.teacher_id !== requester.userId
    ) {
      throw new Error('FORBIDDEN_CLASS_ACCESS');
    }

    const removed = await ClassesModel.removeStudentFromClass(classId, studentId);
    if (!removed) {
      throw new Error('STUDENT_NOT_IN_CLASS');
    }
  },

  async deleteClass(classId: number): Promise<void> {
    const existing = await ClassesModel.findById(classId);
    if (!existing) throw new Error('CLASS_NOT_FOUND');

    const deleted = await ClassesModel.deleteById(classId);
    if (!deleted) throw new Error('CLASS_NOT_FOUND');
  },
};
