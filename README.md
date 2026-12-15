# Filed

A guided case builder for Michigan small-claims disputes. A person describes what happened, the app classifies the dispute, asks follow-up questions in a chat, and drafts a demand letter and court forms for the person to review.

Filed is not a law firm. Filing through MiFILE is demo-only in this code until real court e-filing credentials exist; Ohio, Indiana and Illinois are listed as waitlist states with no workflow.

## Stack

Next.js 16 and React 19, Convex (database and server functions), Clerk (sign-in), Anthropic's API for classification and drafting, pdf-lib for the forms, Tailwind CSS 4.

## Run it

```bash
npm install
npm run dev
```

The app needs a Convex deployment and Clerk keys in `.env.local`. `DEPLOY.md` lists the settings.

## Checks

```bash
npm test               # the new-case draft and checklist rules (Node's test runner)
npm run lint
npx tsc --noEmit
```

## New-case checklist: local preview

The new-case form saves a draft on the device, reopens it, and shows a checklist of which inputs still need attention. To try it without an account or a server:

```bash
npm run intake:preview   # builds intake-preview/index.html
npm run intake:check     # clicks through it in headless Chrome
```

Open `intake-preview/index.html` in a browser. It uses a made-up dispute, makes no network calls, and creates, files and sends nothing.

Where the code lives:

- `src/lib/intake-draft.ts`: the checklist rules and the saved-draft format, shared by everything below.
- `src/components/new-case-form.tsx`: the form.
- `src/components/intake-checklist.tsx`: the checklist card.
- `src/components/saved-draft-card.tsx`: the "resume your draft" card on the cases page.
- `tests/intake-draft.test.tsx`: the tests.
