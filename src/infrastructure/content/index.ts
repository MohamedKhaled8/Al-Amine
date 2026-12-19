import type { IContentRepository } from '@application/services/IContentRepository';

import { BACKEND } from '../data/liveStore';
import { DemoContentRepository } from './DemoContentRepository';
import { LocalContentRepository } from './LocalContentRepository';
import { SupabaseContentRepository } from './SupabaseContentRepository';

export { ContentError } from './contentErrors';

/** The one repository for the configured backend (same rule as the live store). */
export const contentRepository: IContentRepository =
  BACKEND === 'supabase'
    ? new SupabaseContentRepository()
    : BACKEND === 'local'
      ? new LocalContentRepository()
      : new DemoContentRepository();
