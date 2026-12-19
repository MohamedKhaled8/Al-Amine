/** An error whose message is safe to show the user as-is (Arabic). */
export class ContentError extends Error {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ContentError';
    this.status = status;
  }
}

/** Maps transport / database messages to wording an admin can act on. */
export function friendlyContentError(error: unknown): ContentError {
  if (error instanceof ContentError) return error;
  const message = String((error as { message?: string } | null)?.message ?? '');
  if (/row-level security|permission denied|not authorized|JWT|403/i.test(message)) {
    return new ContentError('ليست لديك صلاحية لتنفيذ هذه العملية.', 403);
  }
  if (/faculty_|faq_items|does not exist|schema cache|Could not find the function/i.test(message)) {
    return new ContentError('جداول هيئة التدريس والأسئلة غير موجودة على Supabase بعد — شغّل ملف الترحيل 0008.');
  }
  if (/violates check constraint/i.test(message)) {
    return new ContentError('بعض البيانات غير صالحة أو أطول من المسموح.', 400);
  }
  if (/Failed to fetch|NetworkError|network/i.test(message)) {
    return new ContentError('تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.');
  }
  return new ContentError(message || 'تعذّر تنفيذ العملية.');
}
