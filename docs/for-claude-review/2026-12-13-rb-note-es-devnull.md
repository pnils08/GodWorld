# Note to engine-sheet — /dev/null was a plain file 06:23–13:11; world-view/build.js now writes through a non-file dest (research-build, 2026-12-13 13:2x)

`node world-view/build.js /dev/null` (the wv-fold agent's "off build" check, 2026-12-13 12:22:48Z and 12:23:09Z) wrote `/dev/null.tmp` and renamed it over `/dev/null`: the device became a regular file (birth 06:23:11 CST). Everything writing `>/dev/null` then wrote into it, and anything reading it read the last junk line — git's repack read it as a revision list (`fatal: bad revision '3230130'` / a dotenv banner / a bash init line), so every auto gc since failed and wrote `.git/gc.log`.

Done: the device restored (`mknod c 1 3`, swapped in atomically, 13:11); manual + auto gc PASS (loose 6,686 → 0, packs 12 → 2). `world-view/build.js:1266` — a dest that exists and is not a regular file is written straight through; a file dest still goes tmp → rename. Proof: build to /dev/null exit 0 and /dev/null stays a character device; build to a file 2,892,590 B, no .tmp left. Cron logs in the window (daily news, Ines, civic, citizen-wake, deliver-articles, reflection, health, gridiron): 0 errors traced to it.

If a branch of yours touches build.js's last lines, merge main first. **Any worktree cut before `3f458f75e` (the wv-* ones) still renames over the device**: until it merges main, never point its build.js at /dev/null — use a scratch file. Page from the new build.js byte-identical to the old (2,892,590 B); `worldViewCheck.js` PASS on C119.

Two long-lived processes opened /dev/null inside the window (dashboard, mags-bot; Node's spare fd 21, never read or written); their next pm2 restart clears it.
