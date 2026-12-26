import { User } from "lucide-react"
import Image from "next/image"
import { cn } from "@/lib/utils"

interface PersonPhotoProps {
  url: string | null
  alt: string
  sizes: string
  /** Not approved yet, so no resized copy may be kept anywhere else. */
  isPrivate?: boolean
}

/** Fills its parent, which needs a size and `relative`. */
export function PersonPhoto({ url, alt, sizes, isPrivate = false }: PersonPhotoProps) {
  if (url === null) {
    return (
      <span className="flex size-full items-center justify-center bg-muted text-muted-foreground">
        <User aria-hidden className="size-1/3" />
      </span>
    )
  }
  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      // Photos on a developer's machine can't be resized by Next.js.
      unoptimized={isPrivate || !url.startsWith("https://")}
      className="object-cover"
    />
  )
}

/** A small round photo. The name is always written next to it, so it stays silent. */
export function PersonAvatar({ url, className, isPrivate }: Pick<PersonPhotoProps, "url" | "isPrivate"> & { className?: string }) {
  return (
    <span className={cn("relative block size-10 shrink-0 overflow-hidden rounded-full", className)}>
      <PersonPhoto url={url} alt="" sizes="56px" isPrivate={isPrivate} />
    </span>
  )
}
