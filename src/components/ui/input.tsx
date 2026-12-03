import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-stone-400 focus-visible:border-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#303847] dark:bg-[#10141B] dark:text-stone-100",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
