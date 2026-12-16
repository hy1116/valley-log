# ItemImages

Cuts the images the site shows (fish, museum, cooking, shipping and crafting items, everything in the
price list, villager portraits, special items and powers) out of
the installed game's `Content` folder. It reads the original files, so installed mods do not change the result,
and the game does not need to run. `tools/item-images.py` makes only the item images, from a Content Patcher export.

The images are ConcernedApe's: **never commit them**. The tool refuses to write inside the repository.

On the PC with the game (.NET SDK and Stardew Valley 1.6):

```sh
dotnet run --project tools/ItemImages
# writes to <home>/valley-log-item-images; another output folder and game folder:
dotnet run --project tools/ItemImages -p:GamePath="D:/Games/Stardew Valley" -- "D:/images" "D:/Games/Stardew Valley/Content"
```

Then copy what is inside that folder, with its `crafting`, `big`, `villagers` and `powers` folders, to the Mac that runs the site:
`~/Library/Application Support/valley-log/item-images/`. No deploy is needed. Until then the site shows no images.
