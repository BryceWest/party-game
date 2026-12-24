# Christmas Party Game (bryceandhaley.com/party)

Jackbox-style game for Bryce's Christmas party. Vanilla JS + one PHP file, no build step, no database.

## Pages (all in `party/`)
- `index.html` + `play.js` – player phone: party code → pick name → answer questions (resumes at the next unanswered one on any device, can go back and edit) → vote A/B/C → see points.
- `host/index.html` (URL /party/host) + `host.js` – host phone (password): questions, players, and every game button (Start voting, All answers are in, Next question, Show final scores, settings/resets). The gold bar (`renderSplit()`) shows questions per player live while the lists are edited; keep its math in step with `deal.php`.
- `tv/index.html` (URL /party/tv) + `tv.js` – laptop mirrored to the TV. Display only, no buttons. Signs in once with the host password.
- `api/index.php` – whole backend. State is one JSON file `~/party-data/game.json` (outside the web root, locked with flock). Phases: `answer` → `vote` ⇄ `reveal` → `final`.
- `api/deal.php` – who answers which question (see Rules). Saved in game.json as `deal`; re-dealt only when players or questions change, or answers are cleared.
- `common.js` shared helpers (works out the game folder from its own URL, so subfolder pages share it), `app.css` styles. `host.html`/`tv.html` are old links that redirect.
- Party code is a random 4-digit number. No QR code (Bryce didn't want it).
- Names: the host pre-enters every player; players only pick their existing name from a dropdown.

## Rules
- Scoring (`round_result()`): rank answers by vote count; most votes 3 pts, next distinct count 2, next 1. Ties share the place and do not use up places. 0 votes = 0 pts. Players may vote for themselves.
- Split: each question goes to at most 9 players (`MAX_PER_QUESTION`), every player gets the same number of questions (so some questions may get fewer than 9), and groups are mixed so people meet different players each time. Re-dealing mid-game keeps written answers where the limits allow; the rest stay stored but out of the game. The whole party votes on every question.
- TV: all answers show in equal boxes (9 = 3 × 3) and `fit()` shrinks text so nothing runs off the screen.
- Answer authors are never sent to phones or the TV before the results screen.
- The host password is set on the site the first time host.html is opened (stored hashed in game.json). Never put secrets in the repo.
- Bump `?v=` in `index.html`, `host/index.html`, `tv/index.html` and `GAME_VERSION` in api/index.php when changing JS/CSS.

## Deploy = push to `main`
A cPanel cron runs `tools/autodeploy.sh` every 5 minutes on the server: it pulls `main` into `~/repositories/party-game` and copies `party/` to `~/public_html/party/`. Log `~/party-deploy.log`. Server home `/home/tdok7o7w99sd` (same account as calendar-rpg).

## Local test
`PARTY_DATA=/tmp/pdata php -S 127.0.0.1:8099 -t .` then open http://127.0.0.1:8099/party/
