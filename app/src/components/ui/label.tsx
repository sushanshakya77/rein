import { cn } from "@/lib/utils"

const Label = ({ className, ...props }: React.ComponentProps<"label">) => (
  <label
    data-slot="label"
    className={cn(
      "flex items-center gap-8 text-compact-bold text-text-primary select-none peer-disabled:cursor-not-allowed peer-disabled:text-text-disabled",
      className
    )}
    {...props}
  />
)

export { Label }
