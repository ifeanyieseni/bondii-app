const MAX_PHOTO_MB = 10

/** For the file picker. Naming the types makes an iPhone hand over a JPG, not its own HEIC. */
export const PHOTO_TYPES = "image/jpeg,image/png,image/webp,image/gif,image/avif"

/** Returns a message when the file can't be used as a photo, otherwise null. */
export function getPhotoError(file: { type: string; size: number }) {
  if (!PHOTO_TYPES.split(",").includes(file.type)) {
    return "Choose a JPG, PNG, WebP, GIF or AVIF photo"
  }
  if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
    return `Choose a photo smaller than ${MAX_PHOTO_MB} MB`
  }
  return null
}

export function readPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
