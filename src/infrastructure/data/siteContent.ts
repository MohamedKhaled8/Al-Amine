import { useSyncExternalStore } from 'react';
import {
  mergeStudentHome,
  type StudentHomeContent,
} from '@application/content/studentHomeContent';
import { env } from '../config/env';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { BACKEND } from './liveStore';

/**
 * Editable public-page copy. Lives in `site_content` (Supabase, migration 0007)
 * or `/api/site-content` (local server); the demo provider keeps it in the
 * browser. Readable by everyone, writable by admins only.
 */

const PAGE = 'student-home';
const DEMO_KEY = 'alamin.siteContent.student-home';

// site_content is newer than the generated Database types, so it is queried untyped.
const sb = (): any => getSupabaseClient();

let current: StudentHomeContent = mergeStudentHome(null);
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(raw: unknown): void {
  current = mergeStudentHome(raw);
  loaded = true;
  listeners.forEach((l) => l());
}

async function fetchRaw(): Promise<unknown> {
  if (BACKEND === 'off') {
    try {
      return JSON.parse(localStorage.getItem(DEMO_KEY) || 'null');
    } catch {
      return null;
    }
  }
  if (BACKEND === 'supabase') {
    const { data, error } = await sb().from('site_content').select('data').eq('id', PAGE).maybeSingle();
    if (error) throw new Error(error.message);
    return data?.data ?? null;
  }
  const res = await fetch(`${env.authApiUrl || '/api'}/site-content/${PAGE}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json())?.data ?? null;
}

/** Loads the stored copy once; on any failure the page keeps the original wording. */
export function loadStudentHomeContent(force = false): Promise<void> {
  if (loading && !force) return loading;
  if (loaded && !force) return Promise.resolve();
  loading = fetchRaw()
    .then(publish)
    .catch(() => {
      loaded = true;
      listeners.forEach((l) => l());
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

function friendly(message: string): string {
  if (/row-level security|permission|not authorized|403|FORBIDDEN|صلاحية/i.test(message)) {
    return 'ليست لديك صلاحية تعديل محتوى الموقع.';
  }
  if (/site_content|does not exist|schema cache/i.test(message)) {
    return 'جدول محتوى الموقع غير موجود على Supabase بعد — شغّل ملف الترحيل 0007.';
  }
  if (/Failed to fetch|NetworkError|network/i.test(message)) {
    return 'تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.';
  }
  return message || 'تعذّر حفظ المحتوى.';
}

export async function saveStudentHomeContent(value: StudentHomeContent): Promise<void> {
  try {
    if (BACKEND === 'off') {
      localStorage.setItem(DEMO_KEY, JSON.stringify(value));
    } else if (BACKEND === 'supabase') {
      const { error } = await sb().from('site_content').upsert({ id: PAGE, data: value }, { onConflict: 'id' });
      if (error) throw new Error(error.message);
    } else {
      const res = await fetch(`${env.authApiUrl || '/api'}/site-content/${PAGE}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: value }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload?.error?.message || `HTTP ${res.status}`);
      }
    }
  } catch (error) {
    throw new Error(friendly((error as Error).message ?? ''));
  }
  publish(value);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void loadStudentHomeContent();
  return () => {
    listeners.delete(listener);
  };
}

export function useStudentHomeContent(): { content: StudentHomeContent; loaded: boolean } {
  const content = useSyncExternalStore(subscribe, () => current);
  const isLoaded = useSyncExternalStore(subscribe, () => loaded);
  return { content, loaded: isLoaded };
}
