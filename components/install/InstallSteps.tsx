import { EllipsisVertical, Globe, House, Share, SquarePlus, type LucideIcon } from "lucide-react"

const IPHONE_STEPS: [LucideIcon, string][] = [
  [Share, "In Safari, tap Share. It may be under the three dots."],
  [SquarePlus, "Tap Add to Home Screen, then Add."],
  [House, "Open Bondii from your home screen and log in."],
]
const OTHER_STEPS: [LucideIcon, string][] = [
  [EllipsisVertical, "Open your browser's menu."],
  [SquarePlus, "Tap Install app or Add to Home screen."],
  [Globe, "Can't find it? Open bondii.bond in Chrome and try there."],
]

/** For phones that don't let a website ask. */
export function InstallSteps({ onIPhone }: { onIPhone: boolean }) {
  return (
    <ol className="flex flex-col gap-4">
      {(onIPhone ? IPHONE_STEPS : OTHER_STEPS).map(([Icon, text]) => (
        <li key={text} className="flex items-center gap-3">
          <Icon aria-hidden className="size-5 shrink-0" />
          {text}
        </li>
      ))}
    </ol>
  )
}
