# The mod and the tools that read the game

Read with the root `CLAUDE.md`. This applies to `mod/` and to `tools/CatalogGen` and `tools/ItemImages`.

- Building the mod itself (`mod/ValleyLog`) needs Stardew Valley 1.6 and SMAPI 4 installed; see `mod/README.md`. A plain Release build overwrites the release zip in `mod/dist` and the mod installed in the game: to only check that it compiles, use `dotnet build mod/ValleyLog -c Release -p:EnableModZip=false -p:EnableModDeploy=false`.
- `dotnet test mod/ValleyLog.Tests` covers the sync code (`ValleyLog/Sync`) and does not need the game.
- A mod built on the Mac runs on Windows as well: since 1.6 the game is the same .NET build everywhere.
- `tools/CatalogGen` and `tools/ItemImages` read the installed game too. The game's DLLs are x64, so on an Apple Silicon Mac run the tools with an x64 .NET runtime: build them with `dotnet build`, then `DOTNET_ROOT=~/.dotnet-x64 ~/.dotnet-x64/dotnet tools/ItemImages/bin/Debug/net11.0/ItemImages.dll <out> "<game>/Contents/Resources/Content"` (install it with Microsoft's `dotnet-install.sh --runtime dotnet --architecture x64 --install-dir ~/.dotnet-x64`). Pass `-p:GamePath="<game>/Contents/MacOS"` when building them on the Mac.

## Releasing

Use `/release-mod [version]` (`.claude/skills/release-mod`). In short: the version lives in both `ValleyLog.csproj` and `manifest.json`; the server serves the highest `mod/dist/ValleyLog <version>.zip` to everyone as soon as it is pushed, so a released version is never rebuilt or overwritten; with few players, it goes out without waiting for a test in the game, and what to check there goes into `TODO.md`; a notice in `frontend/src/notices.ts` goes out with it.

## Sync code

- `Sync/SnapshotLimits.cs` mirrors the server's limits in `farm/FarmSnapshot.java`. Values over a limit are left out of the snapshot, because a value the server rejects would stop that player's sync. Change both sides together.
- Older mods stay installed for a long time: anything new the mod sends must be optional on the server, and the dashboard must cope without it.
