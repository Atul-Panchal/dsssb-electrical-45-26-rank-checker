# DSSSB Electrical 45/26 Rank Checker

Unofficial community-submitted rank estimator for DSSSB Electrical Overseer / Electrical Inspector, post code 45/26.

## Files
- `index.html` — page structure
- `style.css` — responsive styling
- `app.js` — Supabase connection, score submission, leaderboard and ranks

## Supabase setup
1. Create `public.candidates` and enable RLS.
2. Add a SELECT policy for `anon` and `authenticated` so the public leaderboard can read rows.
3. Create the `public.submit_candidate(...)` RPC function and private edit-token table using the SQL supplied separately in the setup instructions.
4. In `app.js`, replace `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with your project's Project URL and Publishable key.
5. Never put a Supabase secret/service-role key in browser code.

## GitHub Pages
1. Upload all three website files and this README to the repository root.
2. In GitHub, open Settings → Pages.
3. Choose Deploy from a branch, branch `main`, folder `/ (root)`, then Save.
4. Wait for deployment and open the published Pages URL.

## Important limitations
- Ranks are calculated only among submitted records; they are not official DSSSB ranks.
- Different people can submit multiple entries. This starter version does not verify identity or prevent duplicate identities.
- The edit token is stored in the browser's local storage. Clearing browser data or changing devices loses the ability to edit that entry.
- Publicly submitted candidate names and marks are visible. Do not collect roll numbers, phone numbers, email addresses, or other sensitive data.
- Add CAPTCHA/rate limiting and moderation before promoting the site widely.
