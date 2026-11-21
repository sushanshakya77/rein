"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"

import { cn } from "@/lib/utils"

const Switch = ({ className, ...props }: SwitchPrimitive.Root.Props) => (
  <SwitchPrimitive.Root
    data-slot="switch"
    className={cn(
      "group inline-flex h-24 w-40 shrink-0 cursor-pointer items-center rounded-full bg-background-tertiary transition-colors ease-out outline-none focus-visible:ring-4 focus-visible:ring-blue-60/50 disabled:cursor-not-allowed disabled:bg-background-disabled data-checked:bg-background-inverse disabled:data-checked:bg-background-quaternary",
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      data-slot="switch-thumb"
      className="block size-16 translate-x-4 rounded-full bg-background-primary shadow-xs transition-[translate,width] duration-300 ease-spring group-active:w-20 data-checked:translate-x-20 group-active:data-checked:translate-x-16 data-disabled:opacity-70 motion-reduce:transition-none"
    />
  </SwitchPrimitive.Root>
)

export { Switch }
