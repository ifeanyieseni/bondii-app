/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as auth from "../auth.js";
import type * as chats from "../chats.js";
import type * as communities from "../communities.js";
import type * as crons from "../crons.js";
import type * as emails from "../emails.js";
import type * as game from "../game.js";
import type * as gifts from "../gifts.js";
import type * as help from "../help.js";
import type * as localEmails from "../localEmails.js";
import type * as model_access from "../model/access.js";
import type * as model_emailCodes from "../model/emailCodes.js";
import type * as model_environment from "../model/environment.js";
import type * as model_game from "../model/game.js";
import type * as model_gifts from "../model/gifts.js";
import type * as model_hideAccounts from "../model/hideAccounts.js";
import type * as model_limits from "../model/limits.js";
import type * as model_messages from "../model/messages.js";
import type * as model_moderation from "../model/moderation.js";
import type * as model_nearby from "../model/nearby.js";
import type * as model_news from "../model/news.js";
import type * as model_notify from "../model/notify.js";
import type * as model_online from "../model/online.js";
import type * as model_outings from "../model/outings.js";
import type * as model_payments from "../model/payments.js";
import type * as model_people from "../model/people.js";
import type * as model_photos from "../model/photos.js";
import type * as model_plans from "../model/plans.js";
import type * as model_premium from "../model/premium.js";
import type * as model_rooms from "../model/rooms.js";
import type * as model_sender from "../model/sender.js";
import type * as model_voice from "../model/voice.js";
import type * as news from "../news.js";
import type * as notifications from "../notifications.js";
import type * as online from "../online.js";
import type * as outings from "../outings.js";
import type * as passwordReset from "../passwordReset.js";
import type * as payments from "../payments.js";
import type * as people from "../people.js";
import type * as premium from "../premium.js";
import type * as profiles from "../profiles.js";
import type * as push from "../push.js";
import type * as safety from "../safety.js";
import type * as seed from "../seed.js";
import type * as signUp from "../signUp.js";
import type * as team from "../team.js";
import type * as users from "../users.js";
import type * as voice from "../voice.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  auth: typeof auth;
  chats: typeof chats;
  communities: typeof communities;
  crons: typeof crons;
  emails: typeof emails;
  game: typeof game;
  gifts: typeof gifts;
  help: typeof help;
  localEmails: typeof localEmails;
  "model/access": typeof model_access;
  "model/emailCodes": typeof model_emailCodes;
  "model/environment": typeof model_environment;
  "model/game": typeof model_game;
  "model/gifts": typeof model_gifts;
  "model/hideAccounts": typeof model_hideAccounts;
  "model/limits": typeof model_limits;
  "model/messages": typeof model_messages;
  "model/moderation": typeof model_moderation;
  "model/nearby": typeof model_nearby;
  "model/news": typeof model_news;
  "model/notify": typeof model_notify;
  "model/online": typeof model_online;
  "model/outings": typeof model_outings;
  "model/payments": typeof model_payments;
  "model/people": typeof model_people;
  "model/photos": typeof model_photos;
  "model/plans": typeof model_plans;
  "model/premium": typeof model_premium;
  "model/rooms": typeof model_rooms;
  "model/sender": typeof model_sender;
  "model/voice": typeof model_voice;
  news: typeof news;
  notifications: typeof notifications;
  online: typeof online;
  outings: typeof outings;
  passwordReset: typeof passwordReset;
  payments: typeof payments;
  people: typeof people;
  premium: typeof premium;
  profiles: typeof profiles;
  push: typeof push;
  safety: typeof safety;
  seed: typeof seed;
  signUp: typeof signUp;
  team: typeof team;
  users: typeof users;
  voice: typeof voice;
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
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
