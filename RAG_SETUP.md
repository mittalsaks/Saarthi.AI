# Ask Saarthi (RAG) - setup and deploy notes

Nothing in your existing env files or Render / Vercel environment variables needs to change.
The assistant uses the same `GEMINI_API_KEY`, `MONGODB_URI` and `JWT_SECRET` you already have.
No new npm packages were added.

## What changed (only these files)

New files
- backend/src/models/LedgerChunk.js
- backend/src/services/embeddingService.js
- backend/src/services/ragService.js
- backend/src/controllers/askController.js
- backend/src/routes/askRoutes.js
- backend/scripts/backfillEmbeddings.js
- backend/scripts/runEval.js
- backend/eval/questions.json
- backend/tests/ragService.test.js
- frontend/src/pages/Ask.jsx
- RAG_SETUP.md (this file)

Small additive edits to existing files
- backend/src/app.js ........................ registers /api/ask
- backend/src/controllers/entryController.js . indexes a new entry after it is saved (non-blocking); removes its chunk on delete
- backend/src/controllers/udhaarController.js  indexes a new udhaar transaction after it is saved (non-blocking); removes chunks when a customer is deleted
- backend/package.json ..................... two npm scripts: backfill, eval
- backend/.env.example ..................... commented, optional variables only
- frontend/src/App.jsx ..................... /ask route
- frontend/src/components/layout/AppHeader.jsx  "Ask Saarthi" sidebar link
- frontend/src/locales/en.json ............. nav.ask label

Safety design
- Indexing failures never fail "add entry" / "add transaction": errors are only logged.
- If embeddings or retrieval fail, /api/ask still answers number questions using tools.
- Every query is scoped to the tenantId from the JWT (same scopeToTenant pattern as the rest of the app).
- The LLM never calculates: totals, balances and stock status come from the existing
  statsService / udhaarService / stockService.

## Step 1: test locally (same .env files, nothing new needed)

    cd backend
    npm install
    npm run dev

    cd frontend
    npm install
    npm run dev

Add an entry, then open "Ask Saarthi" in the sidebar.
For records you added BEFORE this feature, run once (safe to re-run) from the backend folder:

    npm run backfill

It only writes to the new ledgerchunks collection. Your real records are untouched.

## Step 2: (recommended) create the Atlas Vector Search index

Atlas -> your cluster -> Browse Collections -> ledgerchunks -> Search Indexes -> Create Search Index
-> choose "Vector Search" -> JSON editor -> paste:

    {
      "fields": [
        { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
        { "type": "filter", "path": "tenantId" }
      ]
    }

Index name: ledger_vector_index
(The ledgerchunks collection appears after the backfill or the first new entry.)
Until the index is ready, the app automatically falls back to an in-app cosine search,
so it works either way.

## Step 3: push to GitHub

The GitHub repo has newer commits than this local folder (for example the append-only
UdhaarTransaction protection), so pull before pushing:

    git checkout -b feature/rag
    git add <the files listed under "What changed">
    git commit -m "Add Ask Saarthi RAG assistant"
    git pull origin main --rebase
    git push origin feature/rag

Merge to main when happy; Render / Vercel redeploy as usual.
Do NOT commit any .env file (your .gitignore already ignores .env).

git status may also list a few files I did not touch (.gitignore, udhaarCron.js,
rateLimiters.js, udhaarAutomationService.js, frontend/.env.example). They were already
modified in your folder (usually line endings). Leave them out of this commit if you like.

## Measure accuracy (this is what you can honestly put on the resume)

1. Edit backend/eval/questions.json: write 30-40 questions whose correct answer you know
   from your own data, and put the facts the answer must contain in "mustInclude".
   Remove "skip": true from the items you use.
2. Log in, copy your token (browser devtools -> Application -> Local Storage -> saarthi_token).
3. Run from the backend folder:

       EVAL_TOKEN=<token> EVAL_API_URL=http://localhost:5000 npm run eval

   It prints "X of Y correct". Use only that real number on your resume.

## Rollback

Delete the branch, or remove the /api/ask line in app.js. The old app is unaffected either way.

## Existing issues I noticed (not changed by me)

- backend/package-lock.json is out of sync with package.json (helmet, express-rate-limit,
  express-mongo-sanitize, gcp-metadata missing). npm install works; npm ci fails.
  If Render uses npm ci, run npm install locally and commit the updated lock file.
- tests/reportMath.test.js expects the CSV title "Saarthi.ai Report" but reportService
  writes "Saarthi.ai - Business Report", so that one test fails.
