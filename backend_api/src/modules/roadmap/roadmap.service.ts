import { RoadmapModel } from './roadmap.model';
import {
  RoadmapStatus,
  StaffRoadmapFilterQueryDto,
  StaffRoadmapItemDto,
  StaffUpdateRoadmapDto,
  StudentRoadmapItemDto,
  StudentRoadmapSummaryDto,
} from './roadmap.dto';

function mapStudentRoadmapRow(r: any): StudentRoadmapItemDto {
  return {
    id: r.id,
    studentId: r.student_id,
    kcId: r.kc_id,
    kcCode: r.kc_code,
    kcName: r.kc_name,
    kcCategory: r.kc_category,
    unitId: r.unit_id,
    priorityLevel: Number(r.priority_level),
    masteryScore: Number(r.mastery_score),
    status: r.status as RoadmapStatus,
    recommendationPlaylist: r.recommendation_playlist || [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapStaffRoadmapRow(r: any): StaffRoadmapItemDto {
  return {
    ...mapStudentRoadmapRow(r),
    studentFullName: r.student_full_name ?? null,
    studentEmail: r.student_email ?? null,
  };
}

export const RoadmapService = {
  /** 1. Học sinh lấy danh sách lộ trình cá nhân */
  async getMyRoadmap(studentId: number): Promise<StudentRoadmapItemDto[]> {
    const rows = await RoadmapModel.findByStudentId(studentId);
    return rows.map(mapStudentRoadmapRow);
  },

  /** 2. Học sinh lấy thống kê tổng quan lộ trình cá nhân */
  async getMyRoadmapSummary(studentId: number): Promise<StudentRoadmapSummaryDto> {
    const row = await RoadmapModel.getSummaryByStudentId(studentId);
    return {
      totalItems: Number(row?.total_items || 0),
      inProgressCount: Number(row?.in_progress_count || 0),
      completedCount: Number(row?.completed_count || 0),
      highPriorityCount: Number(row?.high_priority_count || 0),
      averageMasteryScore: Number(row?.average_mastery_score || 0),
    };
  },

  /** 3. Học sinh xem chi tiết 1 mục lộ trình của bản thân */
  async getMyRoadmapDetail(
    studentId: number,
    roadmapId: number,
  ): Promise<StudentRoadmapItemDto> {
    const row = await RoadmapModel.findDetailByIdAndStudent(roadmapId, studentId);
    if (!row) {
      throw new Error('ROADMAP_NOT_FOUND');
    }
    return mapStudentRoadmapRow(row);
  },

  /** 4. Học sinh cập nhật trạng thái hoàn thành 1 mục lộ trình */
  async updateMyRoadmapStatus(
    studentId: number,
    roadmapId: number,
    status: RoadmapStatus,
  ): Promise<void> {
    const updated = await RoadmapModel.updateStatusByStudent(roadmapId, studentId, status);
    if (!updated) {
      throw new Error('ROADMAP_NOT_FOUND');
    }
  },

  /** 5. Admin / Teacher xem danh sách lộ trình của học sinh (có phân trang & bộ lọc) */
  async getAllRoadmapsForStaff(filter: StaffRoadmapFilterQueryDto) {
    const { rows, total, page, limit } = await RoadmapModel.findAllForStaff(filter);
    return {
      data: rows.map(mapStaffRoadmapRow),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  /** 6. Admin / Teacher xem chi tiết 1 mục lộ trình bất kỳ */
  async getRoadmapDetailForStaff(roadmapId: number): Promise<StaffRoadmapItemDto> {
    const row = await RoadmapModel.findDetailForStaff(roadmapId);
    if (!row) {
      throw new Error('ROADMAP_NOT_FOUND');
    }
    return mapStaffRoadmapRow(row);
  },

  /** 7. Admin / Teacher chỉnh sửa mức ưu tiên, trạng thái hoặc playlist bài học */
  async updateRoadmapByStaff(
    roadmapId: number,
    payload: StaffUpdateRoadmapDto,
  ): Promise<StaffRoadmapItemDto> {
    if (
      payload.priorityLevel === undefined &&
      payload.status === undefined &&
      payload.recommendationPlaylist === undefined
    ) {
      throw new Error('NO_FIELDS_TO_UPDATE');
    }

    const updated = await RoadmapModel.updateByStaff(roadmapId, payload);
    if (!updated) {
      throw new Error('ROADMAP_NOT_FOUND');
    }

    return this.getRoadmapDetailForStaff(roadmapId);
  },
};