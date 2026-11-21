"use client"

import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

const FieldSet = ({
  className,
  ...props
}: React.ComponentProps<"fieldset">) => (
  <fieldset
    data-slot="field-set"
    className={cn(
      "flex flex-col gap-24 has-[>[data-slot=checkbox-group]]:gap-12 has-[>[data-slot=radio-group]]:gap-12",
      className
    )}
    {...props}
  />
)

const FieldLegend = ({
  className,
  variant = "legend",
  ...props
}: React.ComponentProps<"legend"> & { variant?: "legend" | "label" }) => (
  <legend
    data-slot="field-legend"
    data-variant={variant}
    className={cn(
      "mb-12",
      variant === "legend" ? "text-feature-bold" : "text-compact-bold",
      className
    )}
    {...props}
  />
)

const FieldGroup = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="field-group"
    className={cn(
      "group/field-group @container/field-group flex w-full flex-col gap-24 data-[slot=checkbox-group]:gap-12 *:data-[slot=field-group]:gap-16",
      className
    )}
    {...props}
  />
)

const fieldVariants = cva("group/field flex w-full gap-8", {
  variants: {
    orientation: {
      vertical: "flex-col *:w-full [&>.sr-only]:w-auto",
      horizontal:
        "flex-row items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto",
      responsive:
        "flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto",
    },
  },
  defaultVariants: { orientation: "vertical" },
})

const Field = ({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>) => (
  <div
    role="group"
    data-slot="field"
    data-orientation={orientation}
    className={cn(fieldVariants({ orientation }), className)}
    {...props}
  />
)

const FieldContent = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="field-content"
    className={cn("group/field-content flex flex-1 flex-col gap-4", className)}
    {...props}
  />
)

const FieldLabel = ({
  className,
  ...props
}: React.ComponentProps<typeof Label>) => (
  <Label
    data-slot="field-label"
    className={cn(
      "group/field-label peer/field-label flex w-fit has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col has-[>[data-slot=field]]:rounded-16 has-[>[data-slot=field]]:bg-glass-background-surface has-[>[data-slot=field]]:p-16 has-[>[data-slot=field]]:shadow-glass-surface has-[>[data-slot=field]]:backdrop-glass",
      className
    )}
    {...props}
  />
)

const FieldTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    data-slot="field-label"
    className={cn("flex w-fit items-center text-compact-bold", className)}
    {...props}
  />
)

const FieldDescription = ({
  className,
  ...props
}: React.ComponentProps<"p">) => (
  <p
    data-slot="field-description"
    className={cn(
      "text-compact text-text-secondary [&>a]:underline",
      className
    )}
    {...props}
  />
)

const FieldSeparator = ({
  children,
  className,
  ...props
}: React.ComponentProps<"div">) => (
  <div
    data-slot="field-separator"
    data-content={!!children}
    className={cn(
      "flex h-20 items-center gap-8 text-compact text-text-tertiary",
      children &&
        "before:h-px before:flex-1 before:bg-divider after:h-px after:flex-1 after:bg-divider",
      className
    )}
    {...props}
  >
    {children ? (
      <span data-slot="field-separator-content">{children}</span>
    ) : (
      <Separator />
    )}
  </div>
)

const FieldError = ({
  className,
  children,
  errors,
  ...props
}: React.ComponentProps<"div"> & {
  errors?: Array<{ message?: string } | undefined>
}) => {
  const messages = [
    ...new Set(errors?.map((e) => e?.message).filter(Boolean)),
  ] as string[]
  const content =
    children ??
    (messages.length <= 1 ? (
      messages[0]
    ) : (
      <ul className="ml-16 flex list-disc flex-col gap-4">
        {messages.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    ))
  if (!content) return null
  return (
    <div
      role="alert"
      data-slot="field-error"
      className={cn("text-compact text-text-negative", className)}
      {...props}
    >
      {content}
    </div>
  )
}

export {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
}
