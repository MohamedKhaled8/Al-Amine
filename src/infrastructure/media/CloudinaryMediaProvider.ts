import {
  IMediaProvider,
  MediaUploadRequest,
  MediaUploadResult,
} from '@application/services/IMediaProvider';
import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { MediaAssetType, MediaProviderName } from '@domain/enums';
import { env } from '../config/env';

interface CloudinaryUploadResponse {
  readonly public_id: string;
  readonly secure_url: string;
  readonly format?: string;
  readonly bytes?: number;
  readonly width?: number;
  readonly height?: number;
  readonly resource_type?: string;
}

export class CloudinaryMediaProvider implements IMediaProvider {
  public readonly providerName: MediaProviderName = 'cloudinary';

  public supports(assetType: MediaAssetType): boolean {
    return assetType === MediaAssetType.IMAGE;
  }

  public async upload(
    request: MediaUploadRequest,
  ): Promise<Result<MediaUploadResult, AppError>> {
    if (!this.supports(request.assetType)) {
      return err(
        AppError.validation(
          `CloudinaryMediaProvider does not support asset type: ${request.assetType}`,
        ),
      );
    }

    if (!request.file) {
      return err(AppError.validation('Cloudinary upload requires a file or Blob'));
    }

    if (!env.cloudinaryCloudName || !env.cloudinaryUploadPreset) {
      return err(
        AppError.external('Cloudinary configuration is missing in environment variables'),
      );
    }

    const formData = new FormData();
    formData.append('file', request.file);
    formData.append('upload_preset', env.cloudinaryUploadPreset);
    if (request.folder) {
      formData.append('folder', request.folder);
    }

    try {
      const endpoint = `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/upload`;
      const response = await fetch(endpoint, { method: 'POST', body: formData });
      if (!response.ok) {
        return err(
          AppError.external(`Cloudinary upload failed with status ${response.status}`),
        );
      }

      const data = (await response.json()) as CloudinaryUploadResponse;
      return ok({
        provider: this.providerName,
        publicId: data.public_id,
        url: data.secure_url,
        assetType: request.assetType,
        mimeType: data.format ? `image/${data.format}` : null,
        sizeBytes: data.bytes ?? null,
        durationSeconds: null,
        metadata: {
          width: data.width ?? null,
          height: data.height ?? null,
          resourceType: data.resource_type ?? 'image',
          ...request.metadata,
        },
      });
    } catch (cause) {
      return err(AppError.external('Network error during Cloudinary upload', cause));
    }
  }

  public resolveUrl(
    publicId: string,
    options?: Readonly<Record<string, unknown>>,
  ): string {
    const cloudName = env.cloudinaryCloudName;
    const transform =
      typeof options?.transformation === 'string' && options.transformation.length > 0
        ? `${options.transformation}/`
        : 'f_auto,q_auto/';
    return `https://res.cloudinary.com/${cloudName}/image/upload/${transform}${publicId}`;
  }
}
