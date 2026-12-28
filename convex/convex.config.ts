import { defineApp } from "convex/server"
import { v } from "convex/values"
import auth from "@convex-dev/auth/convex.config.js"
import authEmail from "@convex-dev/auth/components/email/convex.config.js"
import authGoogle from "@convex-dev/auth/components/google/convex.config.js"
import authPassword from "@convex-dev/auth/components/password/convex.config.js"
import presence from "@convex-dev/presence/convex.config.js"
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js"
import resend from "@convex-dev/resend/convex.config.js"

const app = defineApp({
  env: {
    // Where the links in emails open.
    SITE_URL: v.optional(v.string()),
    // Real email needs both of these. Without them, sign-up fails unless
    // LOCAL_DEV is on.
    RESEND_API_KEY: v.optional(v.string()),
    SENDER_EMAIL: v.optional(v.string()),
    // Convex won't start without these two. Until Google sign-in is set up, use
    // "not-set" for both and its button stays hidden.
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    // The pair of keys for notifications. Without them, they aren't offered.
    VAPID_PUBLIC_KEY: v.optional(v.string()),
    VAPID_PRIVATE_KEY: v.optional(v.string()),
    // "true" only on a developer's own machine. See model/environment.ts.
    LOCAL_DEV: v.optional(v.string()),
  },
})

app.use(auth)
app.use(authEmail)
app.use(authPassword)
// Google sends people back to <this deployment>.convex.site/oauth/google/callback
app.use(authGoogle, {
  httpPrefix: "/oauth/google",
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
})
app.use(presence)
app.use(rateLimiter)
app.use(resend)

export default app
