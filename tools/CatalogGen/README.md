# CatalogGen

Generates `src/main/resources/catalog/details/*.json` from the installed game: Korean names and
descriptions (the game's official translation), and how each catalog entry is obtained (fishing spots,
seasons, times and weather; artifact spots, geodes and monster drops; recipe ingredients and how to learn
them; villager birthdays and gift tastes). It also writes the crop list for the profit calculator
(`catalog/crops.json`: growth days, harvest counts, sell and seed prices, from `Data/Crops`, `Data/Objects`
and `Data/Shops`), and the farm buildings Robin builds (`catalog/buildings.json`, from `Data/Buildings`).

`catalog/achievements.json` (`Achievements.cs`) lists the achievements from `Data/Achievements`. What each one counts is only in the
game's code (`Stats.checkFor…Achievements`), so `AchievementGoals` is written by hand: check it after a game update.

`catalog/powers.json` (`Powers.cs`) lists the special items and powers from `Data/Powers`. How to get each one is written by hand in
`PowerSources` (it is scattered over the game's events and code); prices are filled in from `Data/Shops`. The tool stops if a game
update adds a power without a source or with a kind of condition the save parser does not know.

It also writes `catalog/prices.json`: every object's sell price and the shops that sell it, for the price search.

For the bundle pages it writes `catalog/details/bundleItems.json` (`BundleItems.cs`): where and in which seasons to
get everything standard and remixed community center bundles can ask for, other than fish, dishes and museum items.
`catalog/details/bundleRewards.json` (`BundleRewards.cs`) names what they give, and the recipe whose image shows it.

Only ids already in `src/main/resources/catalog/*.json` are written: those files still decide what counts
toward a collection. Run it again after a game update or after adding an id there.

Requires the .NET SDK and Stardew Valley 1.6 (it reads the game's DLLs and `Content` folder).

```sh
dotnet run --project tools/CatalogGen
# or, if the game is not in the default Steam folder:
dotnet run --project tools/CatalogGen -p:GamePath="D:/Games/Stardew Valley" -- "D:/Games/Stardew Valley/Content"
```

Some sources are not in the game data (they are decided in the game's code), such as mine-floor fish,
gem nodes and bone nodes. Those are written by hand in `Program.cs` (`FishNotes`, `MuseumNotes`) and `BundleItems.cs` (`BundleNotes`).
