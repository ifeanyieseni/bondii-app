# Bondii

A place for Christians to find relationships, friends and outings.

## Run it

You need Node 24 and pnpm.

```bash
pnpm install
pnpm dev
```

This starts the website on http://localhost:3250 and its Convex backend together. If Convex asks
about an account the first time, choose to run without one. Everything then stays on your computer.

To work without sending real emails, turn on local testing once. The code or link from each email is then
shown on the page instead. Never turn this on for the live app.

```bash
pnpm exec convex env set LOCAL_DEV true
pnpm exec convex env set AUTH_GOOGLE_CLIENT_ID not-set
pnpm exec convex env set AUTH_GOOGLE_CLIENT_SECRET not-set
pnpm exec convex run seed:sampleOutings
```

The last command adds a few sample outings. It does nothing if there are outings already.

If you keep getting logged out, close any other app that runs on `localhost` with the same login
system. Browsers share cookies between them, so each app logs you out of the other.

## Turn on Google sign-in

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type
   **Web application**.
2. Under **Authorized redirect URIs**, add `http://127.0.0.1:3261/oauth/google/callback`.
3. Save the two values Google gives you. Each command asks for the value, so it stays out of your
   command history.

```bash
pnpm exec convex env set AUTH_GOOGLE_CLIENT_ID
pnpm exec convex env set AUTH_GOOGLE_CLIENT_SECRET
```

The button appears on the login and signup pages by itself. While the Google app is in testing, only
the people you list there as test users can use it.

## Turn on real email

In [Resend](https://resend.com), verify the domain you will send from and make an API key that can
only send. Then:

```bash
pnpm exec convex env set SENDER_EMAIL
pnpm exec convex env set RESEND_API_KEY
```

Real emails go out as soon as both are set, and codes and links stop showing on the page.

## Turn on notifications

Members hear about new messages when Bondii is closed. This needs one pair of keys, made once:

```
node scripts/notification-keys.mjs | pnpm exec convex env set
```

Making new keys later stops notifications on every phone until its owner turns them on again.

On an iPhone, notifications only work after adding Bondii to the home screen. Android and computers
don't need that.

## Add an outing

Only the team can do this, from the Convex dashboard: open **Functions**, choose `outings:create`
and run it. Prices are in kobo, so 7,500 naira is `750000`. Times need a time zone, such as
`2027-02-14T16:00:00+01:00`.

## Run the communities

Members can't create communities. Add the five starter ones with the first command. For another one,
run `communities:create` from the Convex dashboard, under **Functions**.

```bash
pnpm exec convex run communities:addStarters
```

An explicit message is never delivered. It closes the sender's account and adds a report.

## Check photos and reports

The team works from the **Team page** in the app's menu. New photos wait there until someone
approves them, and other members can't see them before that. The page also lists reports, and it
closes and reopens accounts. Every action is kept in the `teamLog` table.

Add someone to the team, or take them off it, by the email they log in with:

```bash
pnpm exec convex run team:add '{"email":"someone@example.com"}'
pnpm exec convex run team:remove '{"email":"someone@example.com"}'
```

For the live app, add `--env-file .env.live` to the commands.

## Check it

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Before it goes live

The website goes on Netlify, using `netlify.toml`. In Netlify's environment variables, set
`NEXT_PUBLIC_CONVEX_URL` to the live Convex address, which ends in `.convex.cloud`.

The backend is published separately. Make a file called `.env.live` holding one line,
`CONVEX_DEPLOYMENT=prod:<name of the live deployment>`. Then, first, whenever something in `convex/`
changes:

```bash
pnpm exec convex deploy --env-file .env.live
```

Set these on the live Convex deployment, and leave `LOCAL_DEV` unset:

- `SITE_URL`: the address of the website
- `RESEND_API_KEY` and `SENDER_EMAIL`: without them nobody can confirm an email or reset a password
- `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: without them notifications aren't offered
- `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET`. In Google, also add the live redirect
  address, `https://<your deployment>.convex.site/oauth/google/callback`

## Where things are

- `app/`: pages
- `components/`: screens and shared parts
- `convex/`: database, rules about who can do what, and their tests
- `lib/profile-rules.ts`: profile rules used by both the forms and the server
