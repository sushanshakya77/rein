import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

const Input = ({ className, ...props }: InputPrimitive.Props) => (
  <InputPrimitive
    data-slot="input"
    className={cn(
      "h-48 w-full min-w-0 rounded-16 bg-glass-background-control px-16 py-12 text-body-bold text-text-primary shadow-glass-control outline-hidden backdrop-glass-thin ring-inset placeholder:text-body placeholder:text-text-tertiary placeholder:select-none focus:ring-2 focus:ring-text-primary disabled:cursor-not-allowed disabled:bg-background-disabled disabled:text-text-disabled disabled:placeholder:text-text-disabled aria-invalid:ring-2 aria-invalid:ring-border-negative",
      className
    )}
    {...props}
  />
)

export { Input }
