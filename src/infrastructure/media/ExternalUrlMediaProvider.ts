import {
  IMediaProvider,
  MediaUploadRequest,
  MediaUploadResult,
} from '@application/services/IMediaProvider';
import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { MediaAssetType, MediaProviderName } from '@domain/enums';
import { env } from '../config/env';

/**
 * Provider-agnostic adapter for external video/audio sources.
 * Stores canonical URL + metadata so the underlying streaming provider
 * can be swapped without changing domain or application logic.
 */
export class ExternalUrlMediaProvider implements IMediaProvider {
  public readonly providerName: MediaProviderName = 'external_url';

  public supports(assetType: MediaAssetType): boolean {
    return assetType === MediaAssetType.VIDEO || assetType === MediaAssetType.AUDIO;
  }

  public async upload(
    request: MediaUploadRequest,
  ): Promise<Result<MediaUploadResult, AppError>> {
    if (!this.supports(request.assetType)) {
      return err(
        AppError.validation(
          `ExternalUrlMediaProvider does not support asset type: ${request.assetType}`,
        ),
      );
    }

    if (!request.externalUrl || request.externalUrl.trim().length === 0) {
      return err(
        AppError.validation('ExternalUrlMediaProvider requires a valid externalUrl'),
      );
    }

    const normalizedUrl = request.externalUrl.trim();
    const publicId = this.extractIdentifier(normalizedUrl);

    return ok({
      provider: this.providerName,
      publicId,
      url: normalizedUrl,
      assetType: request.assetType,
      mimeType: null,
      sizeBytes: null,
      durationSeconds:
        typeof request.metadata?.durationSeconds === 'number'
          ? request.metadata.durationSeconds
          : null,
      metadata: request.metadata ?? {},
    });
  }

  public resolveUrl(publicId: string): string {
    if (publicId.startsWith('http://') || publicId.startsWith('https://')) {
      return publicId;
    }
    const base = env.videoProviderBaseUrl.replace(/\/+$/, '');
    return base ? `${base}/${publicId.replace(/^\/+/, '')}` : publicId;
  }

  private extractIdentifier(url: string): string {
    try {
      const parsed = new URL(url);
      return `${parsed.hostname}${parsed.pathname}`;
    } catch {
      return url;
    }
  }
}
