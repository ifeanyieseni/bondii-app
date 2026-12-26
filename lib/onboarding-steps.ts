/** Asked once the email is confirmed. The rest waits until they are in. */
export const PROFILE_STEPS = ["about", "place", "match"] as const

/** Making the account and confirming the email come first. */
export const ACCOUNT_STEP_COUNT = 2
export const TOTAL_STEPS = ACCOUNT_STEP_COUNT + PROFILE_STEPS.length
