import { CheckCircle2, Info, TriangleAlert, XCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { ACTION_TOAST_EVENT, type ActionToastDetail } from "../lib/uiActions";

interface Toast extends ActionToastDetail {
  id: number;
}

export function ActionToastHost() {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ActionToastDetail>).detail;
      setToast({ ...detail, id: Date.now() });
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast(null), 2600);
    };
    window.addEventListener(ACTION_TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(ACTION_TOAST_EVENT, onToast);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ duration: 0.16 }}
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-[#e5e7eb] bg-white p-4 shadow-[0_18px_48px_rgba(16,24,40,0.16)]"
          role="status"
        >
          <div className="flex gap-3">
            <div className={`mt-0.5 ${iconClass(toast.tone)}`}>{iconFor(toast.tone)}</div>
            <div>
              <p className="text-sm font-semibold text-[#101828]">{toast.title}</p>
              {toast.body && <p className="mt-1 text-sm leading-5 text-[#667085]">{toast.body}</p>}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function iconFor(tone: ActionToastDetail["tone"]) {
  if (tone === "danger") return <XCircle size={18} />;
  if (tone === "warning") return <TriangleAlert size={18} />;
  if (tone === "info") return <Info size={18} />;
  return <CheckCircle2 size={18} />;
}

function iconClass(tone: ActionToastDetail["tone"]) {
  if (tone === "danger") return "text-[#b42318]";
  if (tone === "warning") return "text-[#b54708]";
  if (tone === "info") return "text-[#1652f0]";
  return "text-[#027a48]";
}
