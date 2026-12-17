# Valley Log SMAPI mod

Sends the farm state (fish caught, museum donations, friendships, cooking, skill levels, community center bundles, items shipped, crafting, monsters killed, golden walnuts, planted crops, fruit trees and giant crops, professions, achievements, special items and powers, completed requests, farm buildings and Robin's upgrades, weather and time, items held in inventories and chests, money, date) and the installed
SMAPI mod list to the Valley Log server while you play. Only the host sends data in multiplayer, since it has every farmer's data.

## When it syncs

- Immediately when a save loads, each day starts, and after the game saves
- Every `SyncIntervalSeconds` (default 5) while playing, but only if something changed
- At most one request at a time; network errors back off (5s → 5min); a rejected token pauses syncing

On startup the SMAPI console shows the install ID of this download and the dashboard link.

## Opening the dashboard

**F8** opens the farm's dashboard in the default browser (`OpenDashboardKey` in `config.json`: any SMAPI keybind,
`None` turns it off). It does nothing while typing, e.g. in the chat. The first time the game connects, the mod also asks
once whether to open it (`AskedToOpenDashboard`).

The mod asks the server for a single-use code (`POST /api/ingest/owner-code`, valid for 5 minutes) and puts it behind the
`#` of the address, so that browser becomes an owner of the farm without entering the key. Without a code (offline,
older server) the dashboard opens all the same.

## Farm photo

Once per in-game day, while the host is on the farm in daylight, the mod photographs the whole farm and sends it as a
JPEG (`PUT /api/ingest/photo`, at most 2048 pixels, usually under 300 KB). Anyone with the farm's link can see it; the
server keeps only the latest one. `"SendFarmPhoto": false` in `config.json` turns it off, and so does **사진 끄기** on the
dashboard, which also deletes the stored photo.

It draws the farm the way the game's own screenshot feature does, but one 2048-pixel chunk per tick, and compresses it on a
background thread, so the game does not freeze. It leaves no file on the player's computer. No photos in split-screen.

## Error reports

When the mod itself fails to read the farm or take the photo, it sends the error to the site's operator (`POST /api/ingest/errors`):
the exception's type, message and stack, the versions of the mod, SMAPI and the game, and the operating system. User folders and the
farm key are taken out first. The same error is sent once per game session, and a failed report is not retried.
`"ReportErrors": false` in `config.json` turns it off. If SMAPI cannot load the mod at all, nothing can be sent.

## One save per farm

The first save that syncs is linked to the farm (`SaveId` in `config.json`). Other saves loaded later are
not sent, so they cannot overwrite the farm; the game shows a message instead. To move the farm to another
save, load that save and run `valleylog_bind` (or clear `SaveId`).

Values the server would reject (e.g. modded items with ids over 64 characters, which the dashboard does not
show anyway) are left out of the snapshot, so one modded item cannot stop the sync.

Console commands in SMAPI: `valleylog_status`, `valleylog_sync` (send now, and resume after an error),
`valleylog_bind` (link the loaded save to the farm).

In-game messages are translated in `i18n/` (English default, Korean).

## Updating

Use **업데이트 받기** on the farm dashboard (`GET /api/mod/update`): the latest mod without `config.json`.
Close the game and extract it over the installed `Mods/ValleyLog` folder; the existing `config.json` (token,
install ID, linked save) is kept. Downloading the personalized package again instead gives a new install ID and
an unlinked save. The dashboard compares the installed version (from the shared mod list) with
`GET /api/mod/latest` and shows the update when it is newer.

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
  "SaveId": "",
  "ShareModList": true,
  "SendFarmPhoto": true,
  "ReportErrors": true,
  "SyncIntervalSeconds": 5,
  "OpenDashboardKey": "F8"
}
```

## Tests

The game-independent sync code (`ValleyLog/Sync`) is tested without the game:

```sh
dotnet test mod/ValleyLog.Tests
```

`LiveServerAcceptsSnapshot` also sends a real snapshot when `VALLEYLOG_IT_URL` and
`VALLEYLOG_IT_TOKEN` are set; without them it does nothing.
