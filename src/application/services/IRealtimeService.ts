export type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE';

export interface RealtimeChangePayload<TRecord> {
  readonly eventType: RealtimeEventType;
  readonly table: string;
  readonly newRecord: TRecord | null;
  readonly oldRecord: Partial<TRecord> | null;
}

export type UnsubscribeFn = () => void;

export interface IRealtimeService {
  subscribeToTable<TRecord>(
    table: 'attendance_records' | 'evaluations',
    onEvent: (payload: RealtimeChangePayload<TRecord>) => void,
    filter?: string,
  ): UnsubscribeFn;
}
