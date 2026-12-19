/** A teacher of هيئة التدريس. `id` is a stable UUID that owns all of their media. */
export interface FacultyMember {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly bio: string;
  readonly photoUrl: string | null;
  /** where the photo is stored, so replacing it removes the old file */
  readonly photoPath: string | null;
  readonly sortOrder: number;
  readonly isPublished: boolean;
  /** published items only */
  readonly audioCount: number;
  readonly videoCount: number;
  readonly updatedAt: string;
}

export type MediaKind = 'audio' | 'video';

/** `upload`: a file in our storage. `link`: an external video (e.g. YouTube). */
export type MediaSource = 'upload' | 'link';

/** One recording or video. Always belongs to exactly one teacher. */
export interface FacultyMedia {
  readonly id: string;
  readonly teacherId: string;
  readonly kind: MediaKind;
  readonly title: string;
  readonly description: string;
  /** optional grouping inside the teacher's library (e.g. "شرح الأربعين") */
  readonly collection: string;
  readonly source: MediaSource;
  readonly mediaUrl: string;
  readonly storagePath: string | null;
  readonly mime: string | null;
  readonly sizeBytes: number | null;
  readonly durationSeconds: number | null;
  readonly sortOrder: number;
  readonly isPublished: boolean;
  readonly updatedAt: string;
}

export interface MediaPage {
  readonly items: readonly FacultyMedia[];
  readonly total: number;
  readonly collections: readonly string[];
  readonly offset: number;
  readonly limit: number;
}

export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
  readonly sortOrder: number;
  readonly isPublished: boolean;
  readonly updatedAt: string;
}
