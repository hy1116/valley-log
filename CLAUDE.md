# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Valley Log tracks Stardew Valley progress live: a SMAPI mod (C#) sends the farm's state to a Spring Boot server, which stores it in Postgres and pushes it to a React dashboard. Public at https://valleylog.hypepia.com, with an operator's site on its own host.

## Working on this project

Several computers, each with its own Claude Code, push to the same `main`. Only what is in git is shared between them: put lasting project knowledge and working agreements in this file, not in Claude's memory, which stays on one computer. This repository is public, so never write credentials, private addresses or personal data here.

- **Start with `git pull --ff-only`**, and pull again before pushing if the work took a while. If local changes are in the way, they may belong to another session: look at them and ask, do not stash or discard them.
- **Work step by step.** Commit and push each finished step without asking, once its tests, build and lint pass. Remember that this deploys; afterwards check that `/actuator/info` shows the commit.
- **Stage only the files you changed**, by name, after `git status`. Never `git add -A`: another session may have work in the same folder.
- **Several sessions at once on one computer** need a worktree each (`claude --worktree`).
- **The site is for people who are not good with computers.** Avoid extra steps, technical words and anything that has to be configured.

What each computer can do:

| | Mac that hosts the site (has the game too) | Other computers | Windows PC with the game |
|---|---|---|---|
| Server and frontend work, tests | yes | yes | yes |
| Read feedback and the access log (`scripts/`), `/handle-feedback` | yes | no | no |
| Item images served by the site | yes, export too | no | export only (`tools/ItemImages`) |
| Build and release the mod, run `tools/CatalogGen` | yes | no | yes (the usual place) |

Work that needs another computer goes into `TODO.md`. Say clearly that it is not done yet.

`.claude/settings.json` holds the permissions shared by all computers: only commands that check the work, never ones that push, deploy or change data. Personal ones go into `.claude/settings.local.json`, which is not committed.

## Commands

```sh
./gradlew test -PskipFrontend                      # backend tests; needs Docker (Testcontainers, postgres:17)
./gradlew test -PskipFrontend --tests '*AdminIntegrationTest'                    # one class
./gradlew test -PskipFrontend --tests '*AdminIntegrationTest.countsApiTraffic'   # one test
./gradlew bootTestRun -PskipFrontend               # run the server against a throwaway Postgres container
./gradlew bootJar                                  # full build, with the frontend inside the jar

cd frontend
npm run dev                                        # proxies /api and /ws to localhost:18080
npm run build                                      # type check (tsc -b) and bundle
npm run lint                                       # oxlint

dotnet test mod/ValleyLog.Tests                    # the mod's sync code; does not need the game
```

- `-PskipFrontend` leaves out `npm ci` and the Vite build, which otherwise run as part of `processResources`.
- The frontend has no tests.
- The server listens on 18080 (`PORT`). On the machine that hosts the site that port is the live app with the real database, also for `npm run dev`'s proxy: there, run a local server with another `PORT` and point the proxy in `frontend/vite.config.ts` at it.
- Building the mod itself (`mod/ValleyLog`) needs Stardew Valley 1.6 and SMAPI 4 installed; see `mod/README.md`. A plain Release build overwrites the release zip in `mod/dist` and the mod installed in the game: to only check that it compiles, use `dotnet build mod/ValleyLog -c Release -p:EnableModZip=false -p:EnableModDeploy=false`. `tools/CatalogGen` and `tools/ItemImages` read the installed game too. A mod built on the Mac runs on Windows as well: since 1.6 the game is the same .NET build everywhere. The game's DLLs are x64, so on an Apple Silicon Mac run the tools with an x64 .NET runtime: build them with `dotnet build`, then `DOTNET_ROOT=~/.dotnet-x64 ~/.dotnet-x64/dotnet tools/ItemImages/bin/Debug/net11.0/ItemImages.dll <out> "<game>/Contents/Resources/Content"` (install it with Microsoft's `dotnet-install.sh --runtime dotnet --architecture x64 --install-dir ~/.dotnet-x64`). Pass `-p:GamePath="<game>/Contents/MacOS"` when building them on the Mac.

## Deployment

**Pushing to `main` deploys to production** within minutes: GitHub's webhook (`/api/deploy-hook`) touches a file that a LaunchAgent watches, which runs `scripts/auto-deploy.sh` from a clone of its own. Flyway migrations run on startup. `/actuator/info` shows the deployed commit. A commit that fails to build is not retried until the next push.

Secrets and machine-specific settings live outside this public repository, in the app's working directory `~/Library/Application Support/valley-log` (admin login in `config/application.properties`, `webhook-secret`, `discord-webhook`).

## Architecture

**Data flow.** The mod (or an uploaded save, through `save/SaveFileParser`) produces a `FarmSnapshot`. `FarmService.applySnapshot` stores it as JSON on the farm's row, atomically and only if it is newer, records the in-game day in `farm_days` (`FarmHistory`, for the growth charts), and publishes `FarmUpdatedEvent`. After the commit `FarmUpdateBroadcaster` sends the new `FarmView` over STOMP to `/topic/farms/{id}`. Clients can only subscribe. The frontend's `useLiveFarm` merges that with a REST fetch after every reconnect. Progress is never stored: `ProgressCalculator` computes it on read by comparing the snapshot with the catalog, so catalog or calculation fixes apply to existing farms.

**Adding a field to the snapshot** touches: `SnapshotBuilder` and `Sync/FarmSnapshot.cs` in the mod, `farm/FarmSnapshot.java` (with size limits), `SaveFileParser`, `ProgressCalculator`/`SaveProgress`, and the types in `frontend/src/api.ts`. Older mods do not send it, so it must be nullable and the UI must handle null, usually by offering the mod update. `Sync/SnapshotLimits.cs` mirrors the server's limits: a value the server rejects would stop that player's sync.

**Catalog.** `src/main/resources/catalog/*.json` defines what counts towards progress; `catalog/details/*.json` is display data that the server passes through. Most of it is generated by `tools/CatalogGen` from the game's files. `GameCatalog` fails at startup on missing files or duplicate ids.

**Identity without accounts.** A farm's id is a public, read-only link. Its ingest token (`vl_…`, stored only as a hash) allows writing; `IngestAuthInterceptor` checks it for all of `/api/ingest/**` before the body is read. A browser that has shown the token gets an owner token of its own (`FarmOwners`), which can manage goals and the guestbook, write comments, guides and guestbook entries, and make tabs private (`PrivateSections`: the server then leaves their data out of the farm view, its STOMP messages and the goals list for everyone else). The server takes the author's name from the farm, never from the request; older posts still carry nicknames. To edit or delete a post, or to read the reply to their feedback, writers need the secret their browser got when they sent it.

**Mod distribution.** `ModPackageService` takes the highest version in `mod/dist/ValleyLog*.zip` (these zips are committed) and adds a personalized `config.json`. `/api/mod/update` serves the same zip without a config, so players keep theirs when updating.

**Operator's site.** `frontend/admin.html` is a second Vite entry (`src/admin`). `AdminFilter` serves it and `/api/admin/**` only on the admin host and only with a valid Cloudflare Access login, which the app verifies itself. Everywhere else they answer 404.

**Client-side routes** need three places: `frontend/src/main.tsx`, the forwards in `SpaController` (or a reload gives 404), and `sections.ts` if it is a dashboard section.

**Background jobs** are `@Scheduled` methods that delete what is past its retention (`AccessLog`, `FeedbackRetention`, `ApiTraffic`, `ModErrors`, `UnlinkedFarms`) or flush counters. There is a single server instance, and rate limits and pending counts are kept in memory.

## Rules specific to this project

- **Privacy policy:** `PrivacyPage.tsx` promises what is stored, for how long, and that farm data is not passed on. Keep code and page in step, and announce a change in `frontend/src/notices.ts` before it takes effect. `DiscordNotifier` leaves out farm names for this reason.
- **No game art in the repository.** It is public and the images are ConcernedApe's; they are served from a folder outside it (`valleylog.item-images.dir`).
- **Addresses of visitors** come from `ClientAddress`, never from `X-Forwarded-For`, which visitors can make up.
- **Static files without a hash in their name** (favicon, icons) are cached by Cloudflare for hours: raise the `?v=` in the HTML when one changes.
- User-facing text is Korean in a friendly 해요 style; comments and commit messages are Korean too, in the plain 한다 style; identifiers, exception and log messages are English. Commit subjects are short and say what changes ("운영자 사이트에 API 트래픽 표시").
- **Never edit a migration that was deployed**, not even its comments: Flyway compares checksums and the server would not start. That is why the comments in `V1`–`V9` are still English.
- The UI is clean and neutral (zinc tokens in `frontend/src/index.css`, light and dark), not decorated in the style of the game. Green is for completed things only. The theme is `data-theme` on `<html>`, set by `public/theme.js` and `src/theme.ts`: do not use `prefers-color-scheme` in CSS.
- `TODO.md` (Korean) holds planned work, including what has to be done on the PC that has the game.
