export interface ActionToastDetail {
  title: string;
  body?: string;
  tone?: "success" | "info" | "warning" | "danger";
}

export const ACTION_TOAST_EVENT = "polybot:action-toast";

export function showActionToast(title: string, body?: string, tone: ActionToastDetail["tone"] = "success") {
  window.dispatchEvent(new CustomEvent<ActionToastDetail>(ACTION_TOAST_EVENT, { detail: { title, body, tone } }));
}

export async function copyText(text: string, label = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    showActionToast(label, text, "success");
  } catch {
    showActionToast("Copy failed", "Clipboard permission is unavailable in this browser.", "warning");
  }
}
