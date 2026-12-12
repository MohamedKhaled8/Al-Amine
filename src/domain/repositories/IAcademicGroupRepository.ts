import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import { AcademicGroup, GroupMember } from '../entities/AcademicGroup';
import { GroupMemberRole } from '../enums';

export interface CreateAcademicGroupInput {
  readonly name: string;
  readonly code?: string | null;
  readonly description?: string | null;
  readonly academicYear: string;
  readonly createdBy?: string | null;
}

export interface AddGroupMemberInput {
  readonly groupId: string;
  readonly profileId: string;
  readonly memberRole: GroupMemberRole;
}

export interface IAcademicGroupRepository {
  getById(id: string): Promise<Result<AcademicGroup, AppError>>;
  listActive(): Promise<Result<readonly AcademicGroup[], AppError>>;
  create(input: CreateAcademicGroupInput): Promise<Result<AcademicGroup, AppError>>;
  listMembers(groupId: string): Promise<Result<readonly GroupMember[], AppError>>;
  addMember(input: AddGroupMemberInput): Promise<Result<GroupMember, AppError>>;
  removeMember(groupId: string, profileId: string): Promise<Result<void, AppError>>;
}
