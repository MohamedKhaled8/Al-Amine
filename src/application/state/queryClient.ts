import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 15,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const queryKeys = {
  profiles: {
    all: ['profiles'] as const,
    detail: (id: string) => ['profiles', id] as const,
  },
  groups: {
    all: ['academic_groups'] as const,
    detail: (id: string) => ['academic_groups', id] as const,
    members: (groupId: string) => ['academic_groups', groupId, 'members'] as const,
  },
  attendance: {
    sessions: (groupId: string) => ['attendance_sessions', groupId] as const,
    records: (sessionId: string) => ['attendance_records', sessionId] as const,
  },
  evaluations: {
    templates: ['evaluation_templates'] as const,
    bySubject: (subjectId: string) => ['evaluations', 'subject', subjectId] as const,
    scores: (evaluationId: string) => ['evaluation_scores', evaluationId] as const,
  },
  media: {
    attachmentsByGroup: (groupId: string) => ['lesson_attachments', groupId] as const,
  },
} as const;
