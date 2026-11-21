import { createContext, useContext } from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"

import { cn } from "@/lib/utils"

type Variant = "underline" | "segmented"

const VariantContext = createContext<Variant>("underline")

const Tabs = ({
  className,
  variant = "underline",
  ...props
}: TabsPrimitive.Root.Props & { variant?: Variant }) => (
  <VariantContext value={variant}>
    <TabsPrimitive.Root
      data-slot="tabs"
      data-variant={variant}
      className={cn("flex flex-col gap-16", className)}
      {...props}
    />
  </VariantContext>
)

const listStyles: Record<Variant, string> = {
  underline: "relative isolate flex gap-x-24",
  segmented:
    "relative isolate flex h-36 w-fit gap-[2px] rounded-full bg-background-tertiary p-4 select-none",
}

const tabStyles: Record<Variant, string> = {
  underline:
    "py-4 text-body-bold whitespace-nowrap text-text-tertiary transition-colors ease-out hover:text-text-primary data-active:text-text-primary",
  segmented:
    "flex h-28 items-center justify-center rounded-full px-8 text-compact-bold text-text-tertiary transition-[color,scale] duration-200 data-active:text-text-primary active:scale-95 motion-reduce:active:scale-100",
}

const indicatorStyles: Record<Variant, string> = {
  underline: "bottom-0 h-2 bg-text-primary",
  segmented: "top-4 h-28 rounded-full bg-background-primary shadow-xs",
}

const TabsList = ({
  className,
  children,
  ...props
}: TabsPrimitive.List.Props) => {
  const variant = useContext(VariantContext)
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(listStyles[variant], className)}
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className={cn(
          "absolute left-0 -z-10 w-(--active-tab-width) translate-x-(--active-tab-left) transition-[width,translate] duration-300 ease-spring motion-reduce:transition-none",
          indicatorStyles[variant]
        )}
      />
    </TabsPrimitive.List>
  )
}

const TabsTab = ({ className, ...props }: TabsPrimitive.Tab.Props) => {
  const variant = useContext(VariantContext)
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-tab"
      className={cn(
        "cursor-pointer outline-none focus-visible:ring-4 focus-visible:ring-blue-60/50",
        tabStyles[variant],
        className
      )}
      {...props}
    />
  )
}

const TabsPanel = ({ className, ...props }: TabsPrimitive.Panel.Props) => (
  <TabsPrimitive.Panel
    data-slot="tabs-panel"
    className={cn("outline-none", className)}
    {...props}
  />
)

export { Tabs, TabsList, TabsPanel, TabsTab }
