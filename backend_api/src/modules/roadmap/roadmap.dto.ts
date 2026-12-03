export type RoadmapStatus = 'IN_PROGRESS' | 'COMPLETED';

// ─── Request DTOs ────────────────────────────────────────────────────────────

export interface StaffRoadmapFilterQueryDto {
  studentId?: number;
  kcId?: number;
  status?: RoadmapStatus;
  priorityLevel?: number;
  page?: number;
  limit?: number;
}

export interface UpdateMyRoadmapStatusDto {
  status: RoadmapStatus;
}

export interface StaffUpdateRoadmapDto {
  priorityLevel?: number;
  status?: RoadmapStatus;
  recommendationPlaylist?: RoadmapPlaylistItemDto[];
}

// ─── Response DTOs ───────────────────────────────────────────────────────────

export interface RoadmapPlaylistItemDto {
  step: number;
  actionType: 'VOCAB' | 'GRAMMAR' | 'SPEAKING' | 'PRACTICE';
  title: string;
  description: string;
  targetSkill: string;
  estimatedMinutes: number;
}

export interface StudentRoadmapItemDto {
  id: number;
  studentId: number;
  kcId: number;
  kcCode: string;
  kcName: string;
  kcCategory: string;
  unitId: number | null;
  priorityLevel: number;
  masteryScore: number;
  status: RoadmapStatus;
  recommendationPlaylist: RoadmapPlaylistItemDto[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentRoadmapSummaryDto {
  totalItems: number;
  inProgressCount: number;
  completedCount: number;
  highPriorityCount: number;
  averageMasteryScore: number;
}

export interface StaffRoadmapItemDto extends StudentRoadmapItemDto {
  studentFullName: string | null;
  studentEmail: string | null;
}