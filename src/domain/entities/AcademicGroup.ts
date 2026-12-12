import { GroupMemberRole } from '../enums';

export interface AcademicGroup {
  readonly id: string;
  readonly name: string;
  readonly code: string | null;
  readonly description: string | null;
  readonly academicYear: string;
  readonly isActive: boolean;
  readonly createdBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GroupMember {
  readonly id: string;
  readonly groupId: string;
  readonly profileId: string;
  readonly memberRole: GroupMemberRole;
  readonly joinedAt: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}
