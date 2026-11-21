import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center gap-x-4 text-caption-bold whitespace-nowrap",
  {
    variants: {
      variant: {
        inverse:
          "rounded-full bg-background-inverse px-8 py-[2px] text-text-inverse",
        glass:
          "rounded-8 bg-glass-background-control px-8 py-4 text-text-primary shadow-glass-control backdrop-glass-thin",
      },
    },
    defaultVariants: { variant: "inverse" },
  }
)

const Badge = ({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) => (
  <span
    data-slot="badge"
    className={cn(badgeVariants({ variant, className }))}
    {...props}
  />
)

export { Badge, badgeVariants }
