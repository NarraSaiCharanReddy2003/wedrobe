# WedRobe

**Wedding wardrobe plans for stylists and their clients, drafted by the stylist's own Claude and run by an app with no AI inside.**

A client like Amrut finds a stylist like Charan in the WedRobe directory and sends his wedding details once: functions, dates, total budget, sizes and colours. Charan connects his own Claude to WedRobe through MCP and asks it to draft a plan. Claude reads Amrut's saved profile and writes every look, with prices, into WedRobe as a **draft**. Charan edits it, adds photos and publishes. Amrut approves or rejects each look on his phone. Claude reads the feedback and drafts the revision.

| Claude does (on the stylist's own plan) | WedRobe does (hosting only) |
|---|---|
| Plans outfits, writes styling notes, splits prices | Stores clients, budgets and every plan version |
| Revises looks from client feedback | Budget maths, warnings, approvals, publishing |
| | Client-facing pages, photos, activity log |

**No AI inside:** there are no AI SDKs, API keys or model calls anywhere in this app. Run `npm run check:no-ai` to prove it.

---

## Try it on your computer (2 commands)

Needs only [Node.js](https://nodejs.org) 20 or newer. It uses a built-in database, so there's nothing else to install or configure.

```powershell
cd C:\Users\reddy\wedrobe
npm install
npm run local
```
Then open **http://localhost:3000** and log in with a demo account below. Press `Ctrl + C` to stop. Run `npm run local:reset` to start again with fresh demo data.

To connect Claude to this local copy, use the MCP test instead (`npm run test:mcp`). Claude itself can only reach a public URL, so connect Claude after you deploy (below).

---

## Demo logins

| Role | Email | Password |
|---|---|---|
| Stylist | `charan@wedrobe.demo` | the `DEMO_PASSWORD` you set (default `WedRobe@2026`) |
| Client | `amrut@wedrobe.demo` | same |

The demo data is loaded automatically on the first deploy:
- **Amrut Reddy**: accepted, ₹2,00,000 across six functions, no plan yet (the demo starts here)
- **Rahul Verma**: a published plan with one approved and one rejected look
- **Karthik Menon**: a new request waiting to be accepted
- Six stylists in the directory

---

## Deploy it (about 20 minutes, all free tiers)

### 1. Create the database on Supabase
1. Go to [supabase.com](https://supabase.com) → **New project**. Choose the region **Mumbai (ap-south-1)** and set a database password. Save the password somewhere safe.
2. When the project is ready, select **Connect** at the top of the dashboard.
3. Copy the **Transaction pooler** connection string (port **6543**) and replace `[YOUR-PASSWORD]` with your database password. This is your `DATABASE_URL`.

> Use the pooler URL, not the "direct connection". Vercel needs the pooler.

### 2. Put the code on GitHub
Create an empty repository (for example `wedrobe`) and push this folder:
```bash
git init   # skip this line if the folder already has a .git folder
git add .
git commit -m "WedRobe v1"
git branch -M main
git remote add origin https://github.com/<you>/wedrobe.git
git push -u origin main
```
(`.env.local` and `node_modules` are ignored and will not be uploaded.)

### 3. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import your `wedrobe` repository.
2. Under **Environment Variables**, add:
   - `DATABASE_URL`: the Supabase pooler URL from step 1
   - `DEMO_PASSWORD`: a password for the two demo logins (recommended)
3. Select **Deploy**.

Every build first runs `scripts/migrate.ts`, which creates the tables and, if the database is empty, loads the demo data. The build log shows `✔ Database ready.`

### 4. Connect Claude
1. Open your live app → log in as **charan@wedrobe.demo** → **Connect Claude** → **Create my MCP link** → copy it. It is shown only once.
2. In Claude go to **Settings → Connectors → Add custom connector**. Name it **WedRobe** and paste the link as the URL.
3. In a new chat, turn on WedRobe in the tools menu and try:
   > *Look at Amrut's profile in WedRobe and draft a complete wedding wardrobe plan within each function's budget.*

Check the connection from your computer at any time (needs Node.js; run `npm install` once first):
```powershell
# Windows PowerShell
$env:MCP_URL="https://<your-app>.vercel.app/api/mcp?key=wr_..."; npm run test:mcp
```
```bash
# macOS / Linux
MCP_URL="https://<your-app>.vercel.app/api/mcp?key=wr_..." npm run test:mcp
```

---

## The demo flow (for the video)

1. **Claude:** "Look at Amrut's profile in WedRobe and draft a complete wedding wardrobe plan…" A draft v1 appears under *Clients → Amrut Reddy*.
2. **WedRobe (Charan):** open the draft, change a price or line by hand, upload a photo, then **Publish to Amrut**.
3. **WedRobe (Amrut, on a phone):** approve the Haldi look, then reject the Reception look with *"Too dark, want something lighter"*.
4. **Claude:** "Check Amrut's feedback in WedRobe and revise the looks he rejected." Claude creates draft v2 and rewrites only the rejected look, keeping it within ₹40,000.
5. **WedRobe (Charan):** publish v2. **Amrut** refreshes and sees the new look.

Before recording, reset to a clean demo (this **deletes all data**):
```powershell
# Windows PowerShell
$env:DATABASE_URL="<your pooler url>"; $env:DEMO_PASSWORD="<same as Vercel>"; npm run db:reset-demo -- --yes
```
```bash
# macOS / Linux
DATABASE_URL="<your pooler url>" DEMO_PASSWORD="<same as Vercel>" npm run db:reset-demo -- --yes
```
After a reset, create a new MCP link in **Connect Claude** and update it in Claude.

---

## MCP server

Endpoint: `https://<app>/api/mcp?key=<stylist key>` (Streamable HTTP, stateless). The key can also be sent as `Authorization: Bearer <key>`. Every call is scoped to that stylist's own clients.

| Tool | What it does |
|---|---|
| `list_my_clients` | Clients with status, functions, budget, latest plan, rejected looks waiting |
| `get_client_profile` | Measurements, fit, colours, style note, functions with dates and budgets |
| `get_feedback` | Client's decision and comment for every look in the published plan |
| `save_plan_draft` | Saves a new **draft** plan; returns per-function totals and budget warnings |
| `create_revision` | Copies the published plan into a new draft, with look ids and feedback |
| `update_look` | Changes one look in a draft; returns updated totals and warnings |

There is deliberately **no publish tool**. Only the stylist can publish, with a button in the app, so a person always reviews Claude's work before the client sees it.

---

## Run it locally against a real Postgres

For the quickest start, use `npm run local` (above). To use your own Postgres or Supabase instead:
```bash
npm install
copy .env.example .env.local    # Windows (macOS/Linux: cp). Then put your DATABASE_URL in it
npm run db:migrate              # tables and demo data
npm run dev                     # http://localhost:3000
```

| Script | |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Migrate the database, then build (what Vercel runs) |
| `npm run db:migrate` | Apply migrations, load demo data if empty |
| `npm run db:reset-demo -- --yes` | Wipe everything and reload the demo data |
| `npm run db:generate` | Create a new migration after changing `src/db/schema.ts` |
| `npm run test:mcp` | Check the MCP server with the official MCP client |
| `npm run check:no-ai` | Fail if any AI SDK or AI key is in the project |
| `npm run typecheck` / `npm run lint` | Code checks |

## Project structure

```
src/
  app/
    api/mcp/route.ts        MCP endpoint (key auth, stateless transport)
    api/photos/[id]/        Serves look photos stored in Postgres
    actions/                Server actions: auth, stylist, client
    dashboard/              Stylist: clients, client profile + budgets, plan editor, Connect Claude
    my-wedding/             Client: plan view, approve / ask for changes, confirm
    stylists/, request/     Directory with filters, stylist profile, request form
  lib/
    mcp.ts                  MCP tool definitions
    plans.ts                Core logic shared by MCP and the web app (scoping, drafts, revisions, publishing)
    budget.ts               All budget maths (plain arithmetic)
    auth.ts                 Email + password sessions
  db/schema.ts              Database tables (Drizzle ORM)
drizzle/                    SQL migrations
scripts/                    migrate + demo data, MCP test, no-AI check
```

**Stack:** Next.js 16 · TypeScript · Tailwind CSS · Postgres (Supabase) · Drizzle ORM · MCP TypeScript SDK · Vercel.

## Troubleshooting

- **Build fails with "DATABASE_URL is not set":** add it in Vercel → Settings → Environment Variables, then redeploy.
- **Build fails connecting to the database:** use Supabase's *Transaction pooler* URL (port 6543) and check the password.
- **Claude says the key is invalid:** create a new link in *Connect Claude* and update the connector URL in Claude.
- **Can't log in with the demo accounts:** the password is the `DEMO_PASSWORD` that was set on the *first* deploy. Run the reset command above to change it.
