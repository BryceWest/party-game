#!/bin/sh
# Runs on the GoDaddy server every 5 minutes (cPanel cron). Clones the repo the first time,
# then whenever GitHub's main branch has a new commit, pulls it and copies party/ to the live site.
# Log: ~/party-deploy.log   Last run: ~/party-deploy-last.txt
H=/home/tdok7o7w99sd
REPO=$H/repositories/party-game
LIVE=$H/public_html/party/
LOG=$H/party-deploy.log
GIT=$(command -v git || echo /usr/local/cpanel/3rdparty/bin/git)
if [ ! -d "$REPO/.git" ]; then
  "$GIT" clone -q https://github.com/BryceWest/party-game "$REPO" 2>>"$LOG" || { echo "$(date '+%F %T') clone failed" >>"$LOG"; exit 1; }
fi
cd "$REPO" || exit 1
"$GIT" fetch -q origin main 2>>"$LOG" || { echo "$(date '+%F %T') fetch failed" >>"$LOG"; exit 1; }
NEW=$("$GIT" rev-parse origin/main); OLD=$("$GIT" rev-parse HEAD)
date '+%F %T' > $H/party-deploy-last.txt
[ "$NEW" = "$OLD" ] && [ -f "$LIVE/index.html" ] && exit 0
mkdir -p "$LIVE"
"$GIT" reset -q --hard origin/main && /bin/cp -a party/. "$LIVE" \
  && echo "$(date '+%F %T') deployed $("$GIT" log -1 --format='%h %s')" >>"$LOG" \
  || echo "$(date '+%F %T') deploy FAILED at $NEW" >>"$LOG"
