/** New content fades in rather than snapping. The one curve used across the app. */
export const revealClassName =
  "animate-in fade-in duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:duration-150"

/** The next step comes from the right and the previous one from the left. */
export const stepForwardClassName = `${revealClassName} motion-safe:slide-in-from-right-2`
export const stepBackClassName = `${revealClassName} motion-safe:slide-in-from-left-2`
