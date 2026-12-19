import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

import { Btn, Modal } from './UI';

export interface NoticeState {
  readonly tone: 'success' | 'error';
  readonly text: string;
}

/** A short-lived status line for the result of an action ("تم الحفظ" / what failed). */
export function useNotice(timeoutMs = 4500) {
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = useCallback(
    (tone: NoticeState['tone'], text: string) => {
      window.clearTimeout(timer.current);
      setNotice({ tone, text });
      // errors stay until the next action so they can be read
      if (tone === 'success') timer.current = window.setTimeout(() => setNotice(null), timeoutMs);
    },
    [timeoutMs],
  );

  return { notice, success: (t: string) => show('success', t), error: (t: string) => show('error', t), clear: () => setNotice(null) };
}

export function Notice({ notice, onClose }: { notice: NoticeState | null; onClose: () => void }) {
  return (
    <div aria-live="polite" role="status" className="min-h-0">
      {notice && (
        <div
          className={`mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] leading-relaxed rise ${
            notice.tone === 'success'
              ? 'border-[#0B4F3A]/25 bg-[#0B4F3A]/[0.06] text-[#0B4F3A]'
              : 'border-[#A8442F]/30 bg-[#A8442F]/[0.07] text-[#8E3826]'
          }`}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <p className="flex-1">{notice.text}</p>
          <button type="button" onClick={onClose} className="text-[12px] font-medium opacity-70 hover:opacity-100">
            إخفاء
          </button>
        </div>
      )}
    </div>
  );
}

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/** Asks before a destructive action; the confirm button names exactly what happens. */
export function ConfirmDialog({ open, title, message, confirmLabel, busy, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <Btn variant="quiet" onClick={onClose} disabled={busy}>
            إلغاء
          </Btn>
          <Btn
            onClick={onConfirm}
            disabled={busy}
            className="!border-[#A8442F] !bg-[#A8442F] hover:!bg-[#8E3826]"
          >
            {busy ? 'جارٍ الحذف…' : confirmLabel}
          </Btn>
        </div>
      }
    >
      <p className="text-[13.5px] leading-loose text-[#332D24]">{message}</p>
    </Modal>
  );
}
