import { useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  collectionVersion,
  deleteRow,
  isReady,
  patchRow,
  queryRows,
  saveRow,
  subscribeStore,
  type CollectionName,
  type QueryOptions,
  type Row,
} from '@infrastructure/data/liveStore';

export type { CollectionName };

export interface CollectionState<T> {
  /** rows ready for rendering */
  readonly data: readonly T[];
  /** alias kept for older call-sites */
  readonly items: readonly T[];
  /** true until the first server snapshot arrives */
  readonly loading: boolean;
  readonly error: null;
  readonly add: (values: Partial<T>) => Promise<T>;
  readonly update: (id: string, patch: Partial<T>) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
  readonly refresh: () => void;
}

/**
 * Reads a live collection and re-renders whenever it changes — locally or on
 * the server (the store polls for remote changes).
 */
export function useCollection<T = Row>(
  name: CollectionName,
  options: QueryOptions = {},
): CollectionState<T> {
  const subscribe = useCallback((onChange: () => void) => subscribeStore(onChange), []);
  const getSnapshot = useCallback(() => `${collectionVersion(name)}:${isReady()}`, [name]);
  const version = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const optionsKey = JSON.stringify(options ?? {});

  const data = useMemo(
    () => queryRows(name, JSON.parse(optionsKey) as QueryOptions) as unknown as readonly T[],
    // `version` is what makes this recompute after every change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, version, optionsKey],
  );

  const add = useCallback(
    async (values: Partial<T>) => (await saveRow(name, values as Row)) as unknown as T,
    [name],
  );

  const update = useCallback(
    async (id: string, patch: Partial<T>) => {
      await patchRow(name, id, patch as Row);
    },
    [name],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteRow(name, id);
    },
    [name],
  );

  const refresh = useCallback(() => {
    /* the store polls the server — nothing to do here */
  }, []);

  const loading = !version.endsWith('true');
  return { data, items: data, loading, error: null, add, update, remove, refresh };
}

export const useLiveShared = useCollection;
