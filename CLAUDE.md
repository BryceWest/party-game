# Christmas Party Game (bryceandhaley.com/party)

Jackbox-style game for Bryce's Christmas party. Vanilla JS + one PHP file, no build step, no database.

## Pages (all in `party/`)
- `index.html` + `play.js` – player phone: party code → pick name → answer questions (resumes at the next unanswered one on any device, can go back and edit) → vote A/B/C → see points.
- `host.html` + `host.js` – host phone (password): questions, players, and every game button (Start voting, All answers are in, Next question, Show final scores, settings/resets).
- `tv.html` + `tv.js` – laptop mirrored to the TV. Display only, no buttons. Signs in once with the host password.
- `api/index.php` – whole backend. State is one JSON file `~/party-data/game.json` (outside the web root, locked with flock). Phases: `answer` → `vote` ⇄ `reveal` → `final`.
- `common.js` shared helpers, `app.css` styles, `qrcode.js` vendored QR library (MIT).

## Rules
- Scoring (`round_result()`): rank answers by vote count; most votes 3 pts, next distinct count 2, next 1. Ties share the place and do not use up places. 0 votes = 0 pts. Players may vote for themselves.
- Answer authors are never sent to phones or the TV before the results screen.
- The host password is set on the site the first time host.html is opened (stored hashed in game.json). Never put secrets in the repo.
- Bump `?v=` in the three HTML files and `GAME_VERSION` in api/index.php when changing JS/CSS.

## Deploy = push to `main`
A cPanel cron runs `tools/autodeploy.sh` every 5 minutes on the server: it pulls `main` into `~/repositories/party-game` and copies `party/` to `~/public_html/party/`. Log `~/party-deploy.log`. Server home `/home/tdok7o7w99sd` (same account as calendar-rpg).

## Local test
`PARTY_DATA=/tmp/pdata php -S 127.0.0.1:8099 -t .` then open http://127.0.0.1:8099/party/
