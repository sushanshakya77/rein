import { useRemote } from "./remote"
import { getSettings, updateSettings, useSettings, type RecentItem } from "./useSettings"

const RECENT_MAX = 6

// runs a button, Shortcut or app and keeps a copy at the front of Recent; the original never moves
export const useRecent = () => {
  const remote = useRemote()
  const { recent } = useSettings()

  const run = (item: RecentItem) => {
    if (item.kind === "button") remote.send({ t: "runButton", id: item.id }, true)
    if (item.kind === "shortcut") remote.send({ t: "runShortcut", name: item.id }, true)
    if (item.kind === "app") remote.send({ t: "launch", app: item.id }, true)
    const rest = getSettings().recent.filter((r) => r.kind !== item.kind || r.id !== item.id)
    updateSettings({ recent: [item, ...rest].slice(0, RECENT_MAX) })
  }

  return { recent, run }
}
