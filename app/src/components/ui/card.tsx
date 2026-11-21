import { cn } from "@/lib/utils"

const Card = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="card"
    className={cn(
      "flex flex-col gap-16 rounded-24 bg-glass-background-surface p-16 shadow-glass-surface backdrop-glass",
      className
    )}
    {...props}
  />
)

const CardImage = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="card-image"
    className={cn(
      "relative overflow-hidden rounded-16 after:pointer-events-none after:absolute after:inset-0 after:rounded-16 after:shadow-image-inset",
      className
    )}
    {...props}
  />
)

const CardHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="card-header"
    className={cn("flex min-w-0 items-center gap-12", className)}
    {...props}
  />
)

const CardTitle = ({ className, ...props }: React.ComponentProps<"h3">) => (
  <h3
    data-slot="card-title"
    className={cn("truncate text-body-bold", className)}
    {...props}
  />
)

const CardDescription = ({
  className,
  ...props
}: React.ComponentProps<"p">) => (
  <p
    data-slot="card-description"
    className={cn("truncate text-compact text-text-secondary", className)}
    {...props}
  />
)

export { Card, CardDescription, CardHeader, CardImage, CardTitle }
