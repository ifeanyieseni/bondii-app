/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as chats from "../chats.js";
import type * as communities from "../communities.js";
import type * as localEmails from "../localEmails.js";
import type * as model_access from "../model/access.js";
import type * as model_environment from "../model/environment.js";
import type * as model_limits from "../model/limits.js";
import type * as model_moderation from "../model/moderation.js";
import type * as model_people from "../model/people.js";
import type * as model_rooms from "../model/rooms.js";
import type * as moderation from "../moderation.js";
import type * as outings from "../outings.js";
import type * as people from "../people.js";
import type * as profiles from "../profiles.js";
import type * as safety from "../safety.js";
import type * as seed from "../seed.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  chats: typeof chats;
  communities: typeof communities;
  localEmails: typeof localEmails;
  "model/access": typeof model_access;
  "model/environment": typeof model_environment;
  "model/limits": typeof model_limits;
  "model/moderation": typeof model_moderation;
  "model/people": typeof model_people;
  "model/rooms": typeof model_rooms;
  moderation: typeof moderation;
  outings: typeof outings;
  people: typeof people;
  profiles: typeof profiles;
  safety: typeof safety;
  seed: typeof seed;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
