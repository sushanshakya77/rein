import type { ReactNode } from "react"
import { GripVertical } from "lucide-react"
import { Reorder, useDragControls } from "motion/react"

// dragged by the handle only, so the list still scrolls with a finger anywhere else
const Row = <T,>({ value, children }: { value: T; children: ReactNode }) => {
  const controls = useDragControls()
  return (
    <Reorder.Item value={value} dragListener={false} dragControls={controls} className="flex items-center gap-8 rounded-16 bg-background-secondary py-4 pr-4 pl-12">
      <div className="flex min-w-0 flex-1 items-center gap-10">{children}</div>
      <button type="button" aria-label="Drag to reorder" className="touch-none p-8 text-text-tertiary" onPointerDown={(e) => controls.start(e)}>
        <GripVertical className="size-20" />
      </button>
    </Reorder.Item>
  )
}

export const SortableList = <T,>({ items, onReorder, render }: { items: T[]; onReorder: (items: T[]) => void; render: (item: T) => ReactNode }) => (
  <Reorder.Group axis="y" values={items} onReorder={onReorder} className="flex flex-col gap-4">
    {items.map((item) => <Row key={String(item)} value={item}>{render(item)}</Row>)}
  </Reorder.Group>
)
