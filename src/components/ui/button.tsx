import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-stone-900 text-white hover:bg-stone-800 dark:bg-amber-500 dark:text-[#17120A] dark:hover:bg-amber-400",
        destructive: "bg-red-600 text-white hover:bg-red-700",
        outline: "border border-stone-300 bg-white hover:border-stone-400 hover:bg-stone-50 text-stone-900 dark:border-[#303847] dark:bg-[#141922] dark:text-stone-100 dark:hover:bg-[#1B222D]",
        secondary: "bg-stone-100 text-stone-900 hover:bg-stone-200 dark:bg-[#1B222D] dark:text-stone-100 dark:hover:bg-[#232A36]",
        ghost: "hover:bg-stone-100 text-stone-700 dark:hover:bg-[#1B222D] dark:text-stone-300",
        link: "text-amber-700 underline-offset-4 hover:underline dark:text-amber-400",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3 text-xs",
        lg: "h-11 px-6",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
