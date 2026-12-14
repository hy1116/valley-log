# Valley Log SMAPI mod

Sends the farm state (fish caught, museum donations, friendships, cooking, money, date) and the installed
SMAPI mod list to the Valley Log server while you play. Only the host sends data in multiplayer, since it has every farmer's data.

## When it syncs

- Immediately when a save loads, each day starts, and after the game saves
- Every `SyncIntervalSeconds` (default 5) while playing, but only if something changed
- At most one request at a time; network errors back off (5s → 5min); a rejected token pauses syncing

On startup the SMAPI console shows the install ID of this download and the dashboard link.

Console commands in SMAPI: `valleylog_status`, `valleylog_sync` (send now, and resume after an error).

## Build

Requires the .NET SDK (6 or later), **Stardew Valley 1.6 and SMAPI 4 installed** (ModBuildConfig
references the game's DLLs; set `GamePath` if the game is not in the default location).

```sh
cd mod/ValleyLog
dotnet build -c Release
```

This deploys the mod into the game's `Mods` folder for testing and writes the release zip to
`mod/dist/ValleyLog <version>.zip`.

## Serving personalized downloads

The server builds the "my farm" download from the newest `mod/dist/ValleyLog*.zip`
(`valleylog.mod.dist-dir`) and adds a `config.json` with the server URL and the farm's token.
If you build the mod on another computer (e.g. a Windows gaming PC), copy that zip into the
server's `mod/dist/`. Until a zip is present, the website's download button reports that the mod
is not available yet.

Set `PUBLIC_URL` (e.g. `https://valleylog.hypepia.com`) if the URL the server sees differs from the
one players should use; otherwise it is taken from the request (including `X-Forwarded-*`).

## Manual setup

Copy the mod folder into `Mods`, run the game once to create `config.json`, then set:

```json
{
  "Enabled": true,
  "ServerUrl": "https://valleylog.hypepia.com",
  "IngestToken": "vl_...",
  "FarmId": "<farm id from the dashboard URL>",
  "InstallId": "",
  "ShareModList": true,
  "SyncIntervalSeconds": 5
}
```

## Tests

The game-independent sync code (`ValleyLog/Sync`) is tested without the game:

```sh
dotnet test mod/ValleyLog.Tests
```

`LiveServerAcceptsSnapshot` also sends a real snapshot when `VALLEYLOG_IT_URL` and
`VALLEYLOG_IT_TOKEN` are set; without them it does nothing.
