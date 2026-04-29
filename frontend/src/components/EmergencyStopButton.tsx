import { OctagonAlert } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { ConfirmModal } from "./ConfirmModal";

export function EmergencyStopButton({ onStopped, compact = false }: { onStopped?: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        title="Emergency Stop"
        onClick={() => setOpen(true)}
        className={
          compact
            ? "inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#ff3333] text-white transition hover:bg-[#e62e2e] active:scale-[0.98]"
            : "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#ff3333] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#e62e2e] active:scale-[0.98]"
        }
      >
        <OctagonAlert size={16} />
        {!compact && "Emergency Stop"}
      </button>
      <ConfirmModal
        open={open}
        title="Activate emergency stop?"
        body="This stops copy trading and blocks new orders until the setting is manually reset."
        confirmLabel="Stop Bot"
        onClose={() => setOpen(false)}
        onConfirm={async () => {
          await api.emergencyStop();
          setOpen(false);
          onStopped?.();
        }}
      />
    </>
  );
}
