/**
 * Measures how often the assistant gives the right answer on YOUR data.
 *
 * 1. Put real questions + the facts a correct answer must contain in
 *    eval/questions.json (see that file for the format).
 * 2. Log in to your app, copy your JWT (localStorage key "saarthi_token").
 * 3. Run:
 *      EVAL_TOKEN=<jwt> EVAL_API_URL=http://localhost:5000 npm run eval
 *
 * A question PASSES when the answer contains every string in "mustInclude"
 * (case-insensitive). You decide the expected values from your own data,
 * so the final "X of Y correct" number is real and checkable.
 */
const fs = require('fs');
const path = require('path');

const API = (process.env.EVAL_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const TOKEN = process.env.EVAL_TOKEN;
const DELAY_MS = 2500; // stay under the AI rate limiter (30 per 5 min)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!TOKEN) throw new Error('Set EVAL_TOKEN to a valid JWT');
  const file = path.join(__dirname, '..', 'eval', 'questions.json');
  const questions = JSON.parse(fs.readFileSync(file, 'utf8')).filter((q) => !q.skip);

  let pass = 0;
  const rows = [];
  for (const q of questions) {
    let answer = '';
    let ok = false;
    try {
      const res = await fetch(`${API}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ question: q.question }),
      });
      const data = await res.json();
      answer = data.answer || data.error || '';
      const lower = answer.toLowerCase();
      ok = res.ok && (q.mustInclude || []).every((s) => lower.includes(String(s).toLowerCase()));
    } catch (err) {
      answer = `request failed: ${err.message}`;
    }
    if (ok) pass++;
    rows.push({ ok, question: q.question, answer });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${q.question}\n      -> ${answer.replace(/\s+/g, ' ').slice(0, 160)}`);
    await sleep(DELAY_MS);
  }

  console.log(`\nResult: ${pass} of ${questions.length} correct`);
  fs.writeFileSync(path.join(__dirname, '..', 'eval', 'last-run.json'), JSON.stringify(rows, null, 2));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
