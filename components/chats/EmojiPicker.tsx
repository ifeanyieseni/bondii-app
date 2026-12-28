import { Smile } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InputGroupButton } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { EMOJI_GROUPS } from "@/lib/emoji"

interface EmojiPickerProps {
  /** Stays open after this, so more than one can be added. */
  onPick: (emoji: string) => void
  onClosed: () => void
}

export function EmojiPicker({ onPick, onClosed }: EmojiPickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <InputGroupButton size="icon-sm" aria-label="Add an emoji">
          <Smile />
        </InputGroupButton>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        aria-label="Emoji"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onClosed()
        }}
      >
        <ScrollArea className="h-64">
          <div className="flex flex-col gap-3">
            {EMOJI_GROUPS.map(({ name, items }) => (
              <section key={name} className="flex flex-col gap-1">
                <h2 className="text-xs font-medium text-muted-foreground">{name}</h2>
                <div className="grid grid-cols-6 justify-items-center">
                  {items.map(([emoji, label]) => (
                    <Button
                      key={emoji}
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      aria-label={label}
                      onClick={() => onPick(emoji)}
                    >
                      <span aria-hidden className="text-xl">{emoji}</span>
                    </Button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
