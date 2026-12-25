/** Asked once the email is confirmed. */
export const PROFILE_STEPS = [
  "country",
  "state",
  "profile",
  "interests",
  "ideal-match",
  "photos",
] as const

/** Making the account and confirming the email come first. */
export const ACCOUNT_STEP_COUNT = 2
export const TOTAL_STEPS = ACCOUNT_STEP_COUNT + PROFILE_STEPS.length
