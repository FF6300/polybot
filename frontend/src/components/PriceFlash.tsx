import clsx from "clsx";
import type { PropsWithChildren } from "react";

export function PriceFlash({ direction, children }: PropsWithChildren<{ direction?: "up" | "down" }>) {
  return <span className={clsx(direction === "up" && "price-flash-up", direction === "down" && "price-flash-down")}>{children}</span>;
}
