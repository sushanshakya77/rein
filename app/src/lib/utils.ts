import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// ponytail: twMerge can't tell our named type styles from text colors, so declare them
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      rounded: [
        { rounded: ["4", "8", "12", "16", "20", "24", "28", "32", "40"] },
      ],
      "backdrop-filter": [
        "backdrop-glass",
        "backdrop-glass-thin",
        "backdrop-glass-thick",
      ],
      shadow: [
        {
          shadow: [
            "xs",
            "large",
            "glass",
            "glass-surface",
            "glass-control",
            "dropdown",
            "image-inset",
            "logo-inset",
            "inset-1",
            "inset-1_5",
            "inset-2",
          ],
        },
      ],
      "font-size": [
        {
          text: [
            "caption",
            "caption-bold",
            "compact",
            "compact-bold",
            "body",
            "body-bold",
            "feature",
            "feature-bold",
            "title-3",
            "title-2",
            "title-1",
            "spotlight",
            "showcase",
          ],
        },
      ],
    },
  },
})

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
