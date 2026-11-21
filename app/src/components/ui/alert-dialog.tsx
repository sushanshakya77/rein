"use client"

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const AlertDialog = (props: AlertDialogPrimitive.Root.Props) => (
  <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
)

const AlertDialogTrigger = (props: AlertDialogPrimitive.Trigger.Props) => (
  <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
)

const AlertDialogContent = ({
  className,
  ...props
}: AlertDialogPrimitive.Popup.Props) => (
  <AlertDialogPrimitive.Portal>
    <AlertDialogPrimitive.Backdrop
      data-slot="alert-dialog-overlay"
      className="fixed inset-0 z-50 bg-background-overlay transition-opacity duration-150 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0"
    />
    <AlertDialogPrimitive.Popup
      data-slot="alert-dialog-content"
      className={cn(
        "fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-400 -translate-x-1/2 -translate-y-1/2 flex-col rounded-24 bg-glass-background-surface-thick text-text-primary shadow-glass-surface backdrop-glass-thick transition-[opacity,scale] duration-150 ease-out outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
        className
      )}
      {...props}
    />
  </AlertDialogPrimitive.Portal>
)

const AlertDialogHeader = ({
  className,
  ...props
}: React.ComponentProps<"div">) => (
  <div
    data-slot="alert-dialog-header"
    className={cn(
      "flex flex-col items-center gap-8 px-24 pt-24 pb-16 text-center",
      className
    )}
    {...props}
  />
)

const AlertDialogFooter = ({
  className,
  ...props
}: React.ComponentProps<"div">) => (
  <div
    data-slot="alert-dialog-footer"
    className={cn("flex gap-x-8 p-16 *:flex-1", className)}
    {...props}
  />
)

const AlertDialogTitle = ({
  className,
  ...props
}: AlertDialogPrimitive.Title.Props) => (
  <AlertDialogPrimitive.Title
    data-slot="alert-dialog-title"
    className={cn("text-feature-bold", className)}
    {...props}
  />
)

const AlertDialogDescription = ({
  className,
  ...props
}: AlertDialogPrimitive.Description.Props) => (
  <AlertDialogPrimitive.Description
    data-slot="alert-dialog-description"
    className={cn("text-body text-text-secondary", className)}
    {...props}
  />
)

const AlertDialogAction = ({
  variant = "negative",
  ...props
}: React.ComponentProps<typeof Button>) => (
  <AlertDialogPrimitive.Close
    data-slot="alert-dialog-action"
    render={<Button variant={variant} {...props} />}
  />
)

const AlertDialogCancel = ({
  variant = "outline",
  ...props
}: React.ComponentProps<typeof Button>) => (
  <AlertDialogPrimitive.Close
    data-slot="alert-dialog-cancel"
    render={<Button variant={variant} {...props} />}
  />
)

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
}
