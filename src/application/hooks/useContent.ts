import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FacultyMedia, MediaKind, MediaPage } from '@domain/entities/Faculty';
import type {
  FaqInput,
  MediaChange,
  MediaInput,
  ProgressHandler,
  TeacherChange,
  TeacherInput,
} from '@application/services/IContentRepository';
import { contentRepository as repo } from '@infrastructure/content';

/** Recordings / videos fetched per page; the list grows with "عرض المزيد". */
export const MEDIA_PAGE_SIZE = 20;

export const contentKeys = {
  faq: (all: boolean) => ['faq', { all }] as const,
  faqAll: ['faq'] as const,
  teachers: (all: boolean) => ['faculty', 'list', { all }] as const,
  teacher: (id: string) => ['faculty', 'detail', id] as const,
  facultyAll: ['faculty'] as const,
  media: (teacherId: string, kind: MediaKind, collection: string | null, all: boolean) =>
    ['faculty', 'media', teacherId, kind, { collection, all }] as const,
  mediaOf: (teacherId: string) => ['faculty', 'media', teacherId] as const,
};

// ------------------------------------------------------------------- reads

export function useFaqList(all = false) {
  return useQuery({ queryKey: contentKeys.faq(all), queryFn: () => repo.listFaq(all) });
}

export function useTeachers(all = false) {
  return useQuery({ queryKey: contentKeys.teachers(all), queryFn: () => repo.listTeachers(all) });
}

export function useTeacher(id: string | undefined) {
  return useQuery({
    queryKey: contentKeys.teacher(id ?? ''),
    queryFn: () => repo.getTeacher(id as string),
    enabled: !!id,
  });
}

/** One teacher's library of one kind, loaded a page at a time. */
export function useTeacherMedia(
  teacherId: string | undefined,
  kind: MediaKind,
  { collection = null, all = false, enabled = true }: { collection?: string | null; all?: boolean; enabled?: boolean } = {},
) {
  const query = useInfiniteQuery({
    queryKey: contentKeys.media(teacherId ?? '', kind, collection, all),
    queryFn: ({ pageParam }) =>
      repo.listMedia(teacherId as string, { kind, offset: pageParam, limit: MEDIA_PAGE_SIZE, collection, all }),
    initialPageParam: 0,
    getNextPageParam: (last: MediaPage) =>
      last.offset + last.items.length < last.total ? last.offset + last.items.length : undefined,
    enabled: !!teacherId && enabled,
  });
  const pages = query.data?.pages ?? [];
  return {
    ...query,
    items: pages.flatMap((p) => p.items) as readonly FacultyMedia[],
    total: pages[0]?.total ?? 0,
    collections: pages[0]?.collections ?? [],
  };
}

// ---------------------------------------------------------------- writes

export function useFaqMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: contentKeys.faqAll });
  return {
    create: useMutation({ mutationFn: (input: FaqInput) => repo.createFaq(input), onSettled: refresh }),
    update: useMutation({
      mutationFn: ({ id, change }: { id: string; change: Partial<FaqInput> }) => repo.updateFaq(id, change),
      onSettled: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => repo.deleteFaq(id), onSettled: refresh }),
    reorder: useMutation({ mutationFn: (ids: readonly string[]) => repo.reorderFaq(ids), onSettled: refresh }),
  };
}

export function useTeacherMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: contentKeys.facultyAll });
  return {
    create: useMutation({
      mutationFn: ({ input, photo }: { input: TeacherInput; photo: File | null }) => repo.createTeacher(input, photo),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, change }: { id: string; change: TeacherChange }) => repo.updateTeacher(id, change),
      onSettled: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => repo.deleteTeacher(id), onSettled: refresh }),
    reorder: useMutation({ mutationFn: (ids: readonly string[]) => repo.reorderTeachers(ids), onSettled: refresh }),
  };
}

export function useMediaMutations(teacherId: string) {
  const qc = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: contentKeys.mediaOf(teacherId) }),
      // the teacher's published counts change with its library
      qc.invalidateQueries({ queryKey: ['faculty', 'list'] }),
      qc.invalidateQueries({ queryKey: contentKeys.teacher(teacherId) }),
    ]);
  };
  return {
    create: useMutation({
      mutationFn: ({ input, onProgress }: { input: MediaInput; onProgress?: ProgressHandler }) =>
        repo.createMedia(teacherId, input, onProgress),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ current, change, onProgress }: { current: FacultyMedia; change: MediaChange; onProgress?: ProgressHandler }) =>
        repo.updateMedia(current, change, onProgress),
      onSettled: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => repo.deleteMedia(teacherId, id), onSettled: refresh }),
    reorder: useMutation({
      mutationFn: ({ kind, ids }: { kind: MediaKind; ids: readonly string[] }) => repo.reorderMedia(teacherId, kind, ids),
      onSettled: refresh,
    }),
  };
}
