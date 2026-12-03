# Deploying Filed to Vercel

You have to run the deploy yourself — the agent can't push live for you because:
1. `.env.local` contains live keys (never commit it).
2. Publishing to Vercel creates account-level resources.

This is a ~15 minute walk-through.

---

## 1. Get a production Convex deployment

Your current Convex deployment (`warmhearted-mastiff-245`) is a **dev** deployment. For Vercel:

```bash
cd filed
npx convex deploy
```

That command creates a `prod` deployment and prints two values:
- `CONVEX_DEPLOY_KEY` (production)
- `NEXT_PUBLIC_CONVEX_URL` (e.g. `https://something.convex.cloud`)

Save both — they go into Vercel env vars.

Then set the prod env vars on Convex:
```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN "<your Clerk prod issuer>" --prod
```

Seed templates on prod:
```bash
npx convex run --prod seedTemplates:run
```

---

## 2. Get production Clerk keys

Your current Clerk app (`evolved-narwhal-76`) is a **dev** instance — it only authorizes `localhost` origins, so it will not work on your Vercel URL.

In the Clerk dashboard:
1. Switch the instance to **production** (or create a new prod instance).
2. Add your Vercel domain to **Domains** when you have it (you can update this after first deploy).
3. Create the `convex` JWT template (you already did this on dev; do it again on prod).
4. Copy the prod **publishable key** and **secret key**.
5. Copy the prod **issuer URL** (looks like `https://clerk.<your-domain>.com`).

---

## 3. Push to Git

Vercel deploys from a git repo. Pick GitHub/GitLab/Bitbucket. From the `filed/` directory:

```bash
cd filed
git init
git add .
git commit -m "Initial Filed v1"
git branch -M main
# create an empty repo on github.com first, then:
git remote add origin git@github.com:<your-username>/filed.git
git push -u origin main
```

**Double-check before pushing**: `.env.local` is in `.gitignore` and `git status` shows it as untracked. Run `git ls-files | grep env` — should return nothing.

---

## 4. Deploy

```bash
cd filed
npx vercel login           # if not already
npx vercel link            # link this folder to a new Vercel project
npx vercel --prod          # ship it
```

The first `vercel` call asks for project name + scope; pick defaults. After it succeeds you get a URL like `filed-<hash>.vercel.app`.

---

## 5. Set environment variables in Vercel

In **Vercel dashboard → your project → Settings → Environment Variables**, add (Production scope):

| Key | Value |
| --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | from step 1 |
| `CONVEX_DEPLOY_KEY` | from step 1 (also enables `npx convex deploy` during Vercel builds if you want) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | from step 2 |
| `CLERK_SECRET_KEY` | from step 2 |
| `CLERK_JWT_ISSUER_DOMAIN` | from step 2 (same value also set in Convex) |
| `FILED_ANTHROPIC_KEY` | your existing Anthropic key |
| `OPENAI_API_KEY` | your existing OpenAI key |
| `PERPLEXITY_API_KEY` | your existing Perplexity key |
| `RESEND_API_KEY` | from resend.com (optional but recommended) |
| `RESEND_FROM` | e.g. `Filed <noreply@yourdomain.com>` (verify the domain in Resend first) |
| `STRIPE_SECRET_KEY` | live or test from stripe.com |
| `STRIPE_WEBHOOK_SECRET` | after step 6 |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | stripe publishable |
| `LOB_API_KEY` | from lob.com (test mode is fine) |
| `ABC_LEGAL_API_KEY` | when you have the contract |
| `NEXT_PUBLIC_POSTHOG_KEY` | posthog.com |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` |
| `PUBLIC_SITE_URL` | your Vercel URL (used by Convex cron to call back) |

Redeploy from the Vercel UI so the env vars take effect: **Deployments → ⋯ → Redeploy**.

---

## 6. Wire the Stripe webhook

In **Stripe dashboard → Developers → Webhooks → Add endpoint**:
- URL: `https://<your-vercel-url>/api/billing/webhook`
- Events: `checkout.session.completed`

Copy the signing secret and set it as `STRIPE_WEBHOOK_SECRET` in Vercel, then redeploy.

---

## 7. Point Clerk at the live URL

Back in Clerk dashboard → **Domains** → add `https://<your-vercel-url>` (and your custom domain if/when you have one).

Update Convex's auth issuer if needed:
```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN "<prod Clerk issuer>" --prod
```

---

## 8. Smoke test

1. Open the prod URL → landing renders.
2. Sign up → `/app` loads, no Clerk redirect-loop warning.
3. New case → workshop chat replies → case summary populates → demand letter drafts.
4. Open `/app/cases/<id>/file` → DC-84 PDF previews inline.

---

## Rolling back

```bash
npx vercel rollback        # interactive picker
```

## Custom domain

Vercel dashboard → Settings → Domains → add `filedapp.com` (or whatever) and follow the DNS instructions. Once it resolves:

- Update Clerk's allowed domains.
- Update `PUBLIC_SITE_URL` env var.
- (Optional) Update `RESEND_FROM` to that domain after verifying it in Resend.

---

## Re-rotate the keys you pasted in chat

The Anthropic, OpenAI, Grok, Gemini, Perplexity, and Convex deploy keys you posted into the assistant chat are no longer secret. Rotate all six before production traffic.
