import Image from "next/image"
import { cn } from "@/lib/utils"

interface OutingPictureProps {
  url: string
  /** Empty when the words around it say enough. */
  alt?: string
  /** Shows all of an uploaded picture, such as a flyer. Otherwise it is cut to a wide shape. */
  isWhole?: boolean
  /** Not approved yet, so no resized copy may be kept anywhere else. */
  isPrivate?: boolean
  /** The first thing on the page, so it loads first. */
  priority?: boolean
}

export function OutingPicture({
  url,
  alt = "",
  isWhole = false,
  isPrivate = false,
  priority = false,
}: OutingPictureProps) {
  return (
    <Image
      src={url}
      alt={alt}
      width={800}
      height={450}
      priority={priority}
      sizes="(max-width: 448px) 100vw, 448px"
      // Pictures on a developer's machine can't be resized by Next.js.
      unoptimized={isPrivate || !url.startsWith("https://")}
      className={cn("w-full", isWhole ? "h-auto max-h-[70svh] bg-muted object-contain" : "aspect-video object-cover")}
    />
  )
}
