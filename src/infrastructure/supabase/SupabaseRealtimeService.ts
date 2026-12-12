import {
  IRealtimeService,
  RealtimeChangePayload,
  RealtimeEventType,
  UnsubscribeFn,
} from '@application/services/IRealtimeService';
import { getSupabaseClient } from './supabaseClient';

export class SupabaseRealtimeService implements IRealtimeService {
  public subscribeToTable<TRecord>(
    table: 'attendance_records' | 'evaluations',
    onEvent: (payload: RealtimeChangePayload<TRecord>) => void,
    filter?: string,
  ): UnsubscribeFn {
    const supabase = getSupabaseClient();
    const channelName = `realtime:${table}:${filter ?? 'all'}`;

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          ...(filter ? { filter } : {}),
        },
        (payload) => {
          onEvent({
            eventType: payload.eventType as RealtimeEventType,
            table,
            newRecord: (payload.new as TRecord) ?? null,
            oldRecord: (payload.old as Partial<TRecord>) ?? null,
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }
}
