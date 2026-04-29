import { AlertTriangle } from "lucide-react";

export function ConfirmModal({
  open,
  title,
  body,
  confirmLabel = "Confirm",
  onConfirm,
  onClose
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#fef3f2] p-2 text-[#f04438]">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#101828]">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-[#667085]">{body}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#e5e7eb] px-4 py-2 text-sm font-semibold text-[#101828] hover:bg-[#f7f8fa]">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="rounded-lg bg-[#f04438] px-4 py-2 text-sm font-semibold text-white hover:bg-[#d92d20]">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
