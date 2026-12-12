import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import { LessonAttachment, MediaAsset } from '../entities/MediaAsset';
import { MediaAssetType, MediaProviderName } from '../enums';

export interface RegisterMediaAssetInput {
  readonly assetType: MediaAssetType;
  readonly provider: MediaProviderName;
  readonly publicId: string;
  readonly url: string;
  readonly title?: string | null;
  readonly mimeType?: string | null;
  readonly sizeBytes?: number | null;
  readonly durationSeconds?: number | null;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly uploadedBy?: string | null;
}

export interface CreateLessonAttachmentInput {
  readonly groupId: string;
  readonly sessionId?: string | null;
  readonly mediaAssetId: string;
  readonly title: string;
  readonly description?: string | null;
  readonly sortOrder?: number;
  readonly createdBy?: string | null;
}

export interface IMediaRepository {
  registerAsset(input: RegisterMediaAssetInput): Promise<Result<MediaAsset, AppError>>;
  getAssetById(id: string): Promise<Result<MediaAsset, AppError>>;
  listAttachmentsByGroup(groupId: string): Promise<Result<readonly LessonAttachment[], AppError>>;
  attachToLesson(input: CreateLessonAttachmentInput): Promise<Result<LessonAttachment, AppError>>;
}
