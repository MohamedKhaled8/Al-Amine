import {
  countRows,
  deleteRow,
  groupRows,
  patchRow,
  saveRow,
  saveRows,
  sumRows,
  type CollectionName,
  type Row,
} from '@infrastructure/data/liveStore';
import { resetMockDb } from '@infrastructure/mock/mockStore';

/**
 * Thin bridge used by the dashboard screens.
 *
 * Delegates to the live store: shared collections are read from and written to
 * the server database; monthly reports are computed from real records.
 */
const asCollection = (name: string): CollectionName => name as CollectionName;

function fail(message: string): never {
  const error = new Error(message) as Error & { say: string };
  error.say = message;
  throw error;
}

export interface GroupByOptions {
  readonly agg?: 'count' | 'sum';
  readonly field?: string;
  readonly filters?: Row;
}

export interface WriteOptions {
  readonly idField?: string;
  readonly visibleTo?: string;
  readonly groupId?: string;
}

export const db = {
  /** non-blocking notification hook (kept for backwards compatibility) */
  say(message: string): void {
    console.info('[al-amin]', message);
  },

  async put(_name?: string, _values?: Row): Promise<void> {},

  async remove(_name?: string, _id?: string): Promise<void> {},

  async countShared(name: string, filters?: Row): Promise<number> {
    return countRows(asCollection(name), filters);
  },

  async sumShared(name: string, field: string, filters?: Row): Promise<number> {
    return sumRows(asCollection(name), field, filters);
  },

  async groupByShared(
    name: string,
    field: string,
    options: GroupByOptions = {},
  ): Promise<{ key: string; count: number; value: number }[]> {
    return groupRows(asCollection(name), field, options);
  },

  async insertShared(
    name: string,
    values: Row,
    _id?: unknown,
    _options?: WriteOptions,
  ): Promise<Row> {
    try {
      return await saveRow(asCollection(name), values);
    } catch (error) {
      fail((error as { say?: string })?.say || 'تعذّر حفظ السجل.');
    }
  },

  async insertManyShared(
    name: string,
    rows: readonly Row[],
    options: WriteOptions = {},
  ): Promise<Row[]> {
    try {
      return await saveRows(asCollection(name), rows, options.idField);
    } catch (error) {
      fail((error as { say?: string })?.say || 'تعذّر حفظ السجلات.');
    }
  },

  async updateShared(name: string, id: string, patch: Row): Promise<Row | null> {
    try {
      return await patchRow(asCollection(name), id, patch);
    } catch (error) {
      fail((error as { say?: string })?.say || 'تعذّر تحديث السجل.');
    }
  },

  async removeShared(name: string, id: string): Promise<boolean> {
    try {
      return await deleteRow(asCollection(name), id);
    } catch (error) {
      fail((error as { say?: string })?.say || 'تعذّر حذف السجل.');
    }
  },

  /** restores the demo dataset (also available as window.__alaminMock.reset()) */
  resetMockData(): void {
    resetMockDb();
  },
};

export type DbBridge = typeof db;
