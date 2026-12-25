import { env } from "../_generated/server"

/**
 * True only on a developer's own machine, where emails are kept in the
 * database and sample outings can be added. Setting up real email turns it off,
 * so a live site can't end up showing sign-in links.
 */
export function isLocalDev() {
  return env.LOCAL_DEV === "true" && !env.RESEND_API_KEY
}
