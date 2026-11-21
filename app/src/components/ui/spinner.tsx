import { cn } from "@/lib/utils"

const Spinner = ({ className, ...props }: React.ComponentProps<"svg">) => (
  <svg
    data-slot="spinner"
    role="status"
    aria-label="Loading"
    viewBox="0 0 24 24"
    fill="none"
    className={cn("size-16 shrink-0 animate-spin", className)}
    {...props}
  >
    <circle
      cx="12"
      cy="12"
      r="9"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="42"
      strokeDashoffset="14"
    />
  </svg>
)

export { Spinner }
