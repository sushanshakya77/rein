import { cn } from "@/lib/utils"

const Empty = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="empty"
    className={cn(
      "flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-24 rounded-24 p-40 text-center text-balance",
      className
    )}
    {...props}
  />
)

const EmptyHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="empty-header"
    className={cn("flex max-w-320 flex-col items-center gap-8", className)}
    {...props}
  />
)

const EmptyMedia = ({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"div"> & { variant?: "default" | "icon" }) => (
  <div
    data-slot="empty-media"
    data-variant={variant}
    className={cn(
      "mb-8 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
      variant === "icon" &&
        "size-48 rounded-16 bg-background-tertiary text-text-secondary [&_svg]:size-24",
      className
    )}
    {...props}
  />
)

const EmptyTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="empty-title"
    className={cn("text-feature-bold", className)}
    {...props}
  />
)

const EmptyDescription = ({
  className,
  ...props
}: React.ComponentProps<"p">) => (
  <p
    data-slot="empty-description"
    className={cn("text-body text-text-secondary [&>a]:underline", className)}
    {...props}
  />
)

const EmptyContent = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="empty-content"
    className={cn(
      "flex w-full max-w-320 min-w-0 flex-col items-center gap-8",
      className
    )}
    {...props}
  />
)

export {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
}
