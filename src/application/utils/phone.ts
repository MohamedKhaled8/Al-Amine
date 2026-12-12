/**
 * Normalises a phone number typed on the sign-up form: Arabic-Indic digits
 * become Latin, spaces/dashes/brackets are dropped, and the result must hold
 * 8–15 digits with an optional leading "+". Mirrors normalizePhone() in
 * server/security.mjs so both backends store the same value.
 */
export function normalizePhone(raw: string, label = 'رقم الجوال'): { value: string } | { error: string } {
  const value = String(raw ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-().]/g, '');
  if (!value) return { error: `يرجى إدخال ${label}` };
  if (!/^\+?\d{8,15}$/.test(value)) return { error: `${label} غير صحيح — أدخل من 8 إلى 15 رقمًا` };
  return { value };
}
