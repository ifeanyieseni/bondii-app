import type { Id } from "@/convex/_generated/dataModel"

const LONGEST_SIDE = 1600

/** Sends one photo, chosen as a data URL, and returns its storage id. */
export async function uploadPhoto(source: string, createUploadUrl: () => Promise<string>) {
  const photo = await shrink(source)
  const response = await fetch(await createUploadUrl(), {
    method: "POST",
    headers: { "Content-Type": photo.type },
    body: photo,
  })
  if (!response.ok) throw new Error(`Photo upload failed: ${response.status}`)
  const { storageId } = (await response.json()) as { storageId: Id<"_storage"> }
  return storageId
}

/**
 * Redraws the photo as a smaller JPG. This also drops the hidden details phones
 * save in a photo, such as the place it was taken.
 */
async function shrink(source: string) {
  const image = new Image()
  image.src = source
  await image.decode()
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  const context = canvas.getContext("2d")
  if (!context) throw new Error("This browser can't prepare photos")
  context.fillStyle = "white" // JPG has no see-through areas.
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be prepared"))),
      "image/jpeg",
      0.85
    )
  })
}
