import clsx from "clsx";
import type { PropsWithChildren, ReactNode } from "react";

export function Card({
  children,
  className,
  title,
  action
}: PropsWithChildren<{ className?: string; title?: string; action?: ReactNode }>) {
  return (
    <section className={clsx("app-card app-card-hover p-4", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold text-[#101828]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
