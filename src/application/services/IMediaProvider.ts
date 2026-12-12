import { AppError } from '@domain/common/AppError';
import { Result } from '@domain/common/Result';
import { MediaAssetType, MediaProviderName } from '@domain/enums';

export interface MediaUploadRequest {
  readonly file?: File | Blob;
  readonly externalUrl?: string;
  readonly assetType: MediaAssetType;
  readonly folder?: string;
  readonly title?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface MediaUploadResult {
  readonly provider: MediaProviderName;
  readonly publicId: string;
  readonly url: string;
  readonly assetType: MediaAssetType;
  readonly mimeType: string | null;
  readonly sizeBytes: number | null;
  readonly durationSeconds: number | null;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface IMediaProvider {
  readonly providerName: MediaProviderName;
  supports(assetType: MediaAssetType): boolean;
  upload(request: MediaUploadRequest): Promise<Result<MediaUploadResult, AppError>>;
  resolveUrl(publicId: string, options?: Readonly<Record<string, unknown>>): string;
  delete?(publicId: string): Promise<Result<void, AppError>>;
}

export interface IMediaProviderRegistry {
  register(provider: IMediaProvider): void;
  getProvider(providerName: MediaProviderName): Result<IMediaProvider, AppError>;
  getDefaultFor(assetType: MediaAssetType): Result<IMediaProvider, AppError>;
}
