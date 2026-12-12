import {
  IMediaProvider,
  IMediaProviderRegistry,
} from '@application/services/IMediaProvider';
import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { MediaAssetType, MediaProviderName } from '@domain/enums';
import { CloudinaryMediaProvider } from './CloudinaryMediaProvider';
import { ExternalUrlMediaProvider } from './ExternalUrlMediaProvider';

export class MediaProviderRegistry implements IMediaProviderRegistry {
  private readonly providers = new Map<MediaProviderName, IMediaProvider>();

  constructor(initialProviders?: readonly IMediaProvider[]) {
    const defaults = initialProviders ?? [
      new CloudinaryMediaProvider(),
      new ExternalUrlMediaProvider(),
    ];
    for (const provider of defaults) {
      this.register(provider);
    }
  }

  public register(provider: IMediaProvider): void {
    this.providers.set(provider.providerName, provider);
  }

  public getProvider(providerName: MediaProviderName): Result<IMediaProvider, AppError> {
    const provider = this.providers.get(providerName);
    if (!provider) {
      return err(AppError.notFound('MediaProvider', providerName));
    }
    return ok(provider);
  }

  public getDefaultFor(assetType: MediaAssetType): Result<IMediaProvider, AppError> {
    for (const provider of this.providers.values()) {
      if (provider.supports(assetType)) {
        return ok(provider);
      }
    }
    return err(
      AppError.notFound('MediaProvider', `No provider registered for ${assetType}`),
    );
  }
}
