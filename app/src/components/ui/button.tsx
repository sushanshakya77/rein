import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-x-8 rounded-full whitespace-nowrap transition-[color,background-color,box-shadow,scale] duration-150 ease-out outline-none select-none active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-4 focus-visible:ring-blue-60/50 disabled:pointer-events-none disabled:bg-background-disabled disabled:text-text-on-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-background-inverse text-text-inverse hover:bg-background-inverse-hover active:bg-background-inverse-hover",
        secondary:
          "bg-glass-background-control text-text-primary shadow-glass-control backdrop-glass-thin hover:bg-glass-background-control-hover active:bg-glass-background-control-hover",
        outline:
          "bg-transparent text-text-primary shadow-inset-1 shadow-border-tertiary hover:bg-background-primary-hover hover:shadow-border-tertiary-hover active:bg-background-primary-hover",
        ghost:
          "bg-transparent text-text-primary hover:bg-background-primary-hover active:bg-background-primary-hover",
        negative:
          "bg-transparent text-text-negative shadow-inset-1 shadow-border-tertiary hover:bg-background-secondary hover:shadow-border-tertiary-hover active:bg-background-secondary",
        glass:
          "bg-glass-background-control text-text-primary shadow-glass-control backdrop-glass-thin hover:bg-glass-background-control-hover active:bg-glass-background-control-hover",
        link: "text-text-primary hover:underline",
      },
      size: {
        sm: "h-36 px-12 text-compact-bold",
        md: "h-44 px-16 text-body-bold",
        lg: "h-48 px-20 text-body-bold",
        icon: "size-36",
        "icon-md": "size-44",
      },
    },
    compoundVariants: [
      { variant: "link", className: "h-auto rounded-none px-0" },
    ],
    defaultVariants: { variant: "primary", size: "md" },
  }
)

const Button = ({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) => (
  <ButtonPrimitive
    data-slot="button"
    className={cn(buttonVariants({ variant, size, className }))}
    {...props}
  />
)

export { Button, buttonVariants }
