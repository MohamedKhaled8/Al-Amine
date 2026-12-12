import { MediaAssetType, MediaProviderName } from '../enums';

export interface MediaAsset {
  readonly id: string;
  readonly assetType: MediaAssetType;
  readonly provider: MediaProviderName;
  readonly publicId: string;
  readonly url: string;
  readonly title: string | null;
  readonly mimeType: string | null;
  readonly sizeBytes: number | null;
  readonly durationSeconds: number | null;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly uploadedBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface LessonAttachment {
  readonly id: string;
  readonly groupId: string;
  readonly sessionId: string | null;
  readonly mediaAssetId: string;
  readonly title: string;
  readonly description: string | null;
  readonly sortOrder: number;
  readonly createdBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
