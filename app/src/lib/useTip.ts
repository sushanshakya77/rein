import { getSettings, updateSettings, useSettings } from "./useSettings"

// one-time hints at the point of use; each shows until dismissed or until the thing it explains has been done
export const useTip = (id: string) => {
  const { tipsSeen } = useSettings()
  return {
    show: !tipsSeen.includes(id),
    dismiss: () => {
      const seen = getSettings().tipsSeen
      if (!seen.includes(id)) updateSettings({ tipsSeen: [...seen, id] })
    },
  }
}
