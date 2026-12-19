import type {
  FacultyMedia,
  FacultyMember,
  FaqItem,
  MediaKind,
  MediaPage,
} from '@domain/entities/Faculty';

export interface FaqInput {
  readonly question: string;
  readonly answer: string;
  readonly isPublished: boolean;
}

export interface TeacherInput {
  readonly name: string;
  readonly title: string;
  readonly bio: string;
  readonly isPublished: boolean;
}

/** `photo`: a new image to store, `null` to remove the current one, absent to keep it. */
export interface TeacherChange extends Partial<TeacherInput> {
  readonly photo?: File | null;
}

export interface MediaInput {
  readonly kind: MediaKind;
  readonly title: string;
  readonly description: string;
  readonly collection: string;
  readonly isPublished: boolean;
  readonly durationSeconds: number | null;
  /** exactly one of `file` (upload) or `link` (video only) */
  readonly file?: File;
  readonly link?: string;
}

/** Any field may change; `file` / `link` replace the stored media. */
export type MediaChange = Partial<Omit<MediaInput, 'kind'>>;

export interface MediaQuery {
  readonly kind: MediaKind;
  readonly offset: number;
  readonly limit: number;
  readonly collection: string | null;
  /** admins: include unpublished rows */
  readonly all: boolean;
}

export type ProgressHandler = (ratio: number) => void;

/**
 * Managed public content: FAQ and the faculty with a separate media library
 * per teacher. Implementations own the file lifecycle — an upload that never
 * becomes a record, a replaced file and a deleted record's file are removed.
 */
export interface IContentRepository {
  listFaq(all: boolean): Promise<readonly FaqItem[]>;
  createFaq(input: FaqInput): Promise<FaqItem>;
  updateFaq(id: string, change: Partial<FaqInput>): Promise<FaqItem>;
  deleteFaq(id: string): Promise<void>;
  reorderFaq(ids: readonly string[]): Promise<void>;

  listTeachers(all: boolean): Promise<readonly FacultyMember[]>;
  getTeacher(id: string): Promise<FacultyMember>;
  createTeacher(input: TeacherInput, photo: File | null): Promise<FacultyMember>;
  updateTeacher(id: string, change: TeacherChange): Promise<FacultyMember>;
  deleteTeacher(id: string): Promise<void>;
  reorderTeachers(ids: readonly string[]): Promise<void>;

  listMedia(teacherId: string, query: MediaQuery): Promise<MediaPage>;
  createMedia(teacherId: string, input: MediaInput, onProgress?: ProgressHandler): Promise<FacultyMedia>;
  /** `current` is the item being edited (its teacher and kind decide where a new file goes). */
  updateMedia(current: FacultyMedia, change: MediaChange, onProgress?: ProgressHandler): Promise<FacultyMedia>;
  deleteMedia(teacherId: string, mediaId: string): Promise<void>;
  reorderMedia(teacherId: string, kind: MediaKind, ids: readonly string[]): Promise<void>;
}
