// 사이트에 보여 주는 이미지를 설치된 게임의 원본 콘텐츠에서 잘라 낸다. 그래서 설치된 모드의 영향을 받지 않는다:
//
//   dotnet run --project tools/ItemImages -- [<출력 폴더>] [<게임 Content 폴더>]
//
// <아이템 id>.png, crafting/<레시피>.png, big/<큰 제작품 id>.png, villagers/<이름>.png, powers/<능력 id>.png를 쓴다. 이미지는 ConcernedApe의 것이라
// 결과물을 이 공개 저장소에 넣으면 안 된다. 서버의 item-images 폴더로 복사한다(README.md 참고).

using System.Buffers.Binary;
using System.IO.Compression;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Content;
using StardewValley.GameData.BigCraftables;
using StardewValley.GameData.Characters;
using StardewValley.GameData.Objects;
using StardewValley.GameData.Powers;

var outDir = Path.GetFullPath(args.Length > 0 ? args[0]
    : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "valley-log-item-images"));
var contentDir = args.Length > 1 ? args[1] : @"C:\Program Files (x86)\Steam\steamapps\common\Stardew Valley\Content";
var repoRoot = FindRepoRoot();
if ((outDir + Path.DirectorySeparatorChar).StartsWith(repoRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
{
    Console.Error.WriteLine("The images must not end up in the repository: choose a folder outside it.");
    return 1;
}

var content = new ContentManager(new GameServiceContainer(), contentDir);
var objects = content.Load<Dictionary<string, ObjectData>>("Data/Objects");
var bigCraftables = content.Load<Dictionary<string, BigCraftableData>>("Data/BigCraftables");
var recipes = content.Load<Dictionary<string, string>>("Data/CraftingRecipes");
var characters = content.Load<Dictionary<string, CharacterData>>("Data/Characters");
var powers = content.Load<Dictionary<string, PowersData>>("Data/Powers");
var sheets = new Dictionary<string, Sheet>();
var missing = new List<string>();
var written = 0;

foreach (var id in new[] { "fish", "museum", "cooking", "shipping" }.SelectMany(CatalogIds).Concat(PriceIds())
    .Concat(BundleItemIds()).Concat(BundleRewardIds("O")).Distinct())
    Save($"{id}.png", () => ObjectImage(id));

foreach (var id in CatalogIds("crafting"))
    Save($"crafting/{FileName(id)}.png", () =>
    {
        var fields = recipes[id].Split('/');
        var made = fields[2].Split(' ')[0];
        if (fields.Length <= 3 || fields[3] != "true") return ObjectImage(made);
        return BigCraftableImage(made);
    });

foreach (var id in BundleRewardIds("BO"))
    Save($"big/{id}.png", () => BigCraftableImage(id));

// 희귀한 허수아비 여덟 가지.
foreach (var id in new[] { "110", "113", "126", "136", "137", "138", "139", "140" })
    Save($"big/{id}.png", () => BigCraftableImage(id));

foreach (var id in CatalogIds("villagers"))
    Save($"villagers/{FileName(id)}.png", () => Sprite("Portraits/" + (characters[id].TextureName ?? id), 0, 64, 64));

foreach (var id in CatalogIds("powers"))
    Save($"powers/{FileName(id)}.png", () => LoadSheet(powers[id].TexturePath).Crop(powers[id].TexturePosition.X, powers[id].TexturePosition.Y, 16, 16));

Console.WriteLine($"{written} images written to {outDir}");
if (missing.Count == 0) return 0;
Console.WriteLine("Missing:\n  " + string.Join("\n  ", missing));
return 1;

Sheet ObjectImage(string id) => Sprite(objects[id].Texture ?? "Maps/springobjects", objects[id].SpriteIndex, 16, 16);

Sheet BigCraftableImage(string id) => Sprite(bigCraftables[id].Texture ?? "TileSheets/Craftables", bigCraftables[id].SpriteIndex, 16, 32);

Sheet Sprite(string asset, int index, int width, int height)
{
    var sheet = LoadSheet(asset);
    var columns = sheet.Width / width;
    return sheet.Crop(index % columns * width, index / columns * height, width, height);
}

Sheet LoadSheet(string asset)
{
    if (!sheets.TryGetValue(asset, out var sheet))
        sheets[asset] = sheet = Sheet.Load(Path.Combine(contentDir, asset.Replace('\\', '/') + ".xnb"));
    return sheet;
}

void Save(string name, Func<Sheet> image)
{
    try
    {
        var sprite = image();
        if (sprite.IsEmpty) throw new InvalidDataException("the sprite is empty");
        var path = Path.Combine(outDir, name);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllBytes(path, sprite.ToPng());
        written++;
    }
    catch (Exception e)
    {
        missing.Add($"{name}: {e.Message}");
    }
}

List<string> CatalogIds(string name)
{
    var path = Path.Combine(repoRoot, "src", "main", "resources", "catalog", name + ".json");
    return JsonNode.Parse(File.ReadAllText(path))!.AsArray().Select(e => (string)e!["id"]!).ToList();
}

// 가격 탭의 아이템. 씨앗, 비료처럼 도감에 없는 것도 있다.
List<string> PriceIds()
{
    var path = Path.Combine(repoRoot, "src", "main", "resources", "catalog", "prices.json");
    return JsonNode.Parse(File.ReadAllText(path))!.AsObject().Select(e => e.Key).ToList();
}

// 음수 id는 분류 전체("아무 달걀")를 뜻하고 이미지가 없다.
List<string> BundleItemIds()
{
    var path = Path.Combine(repoRoot, "src", "main", "resources", "catalog", "details", "bundleItems.json");
    return JsonNode.Parse(File.ReadAllText(path))!.AsObject().Select(e => e.Key).Where(id => !id.StartsWith('-')).ToList();
}

// 제작 레시피로 만들 수 없는 종류별 보상("O" 아이템, "BO" 큰 제작품). 나머지는 레시피의 이미지를 보여 준다.
List<string> BundleRewardIds(string type)
{
    var path = Path.Combine(repoRoot, "src", "main", "resources", "catalog", "details", "bundleRewards.json");
    return JsonNode.Parse(File.ReadAllText(path))!.AsObject()
        .Where(e => e.Key.StartsWith(type + " ") && e.Value!["recipe"] == null).Select(e => e.Key[(type.Length + 1)..]).ToList();
}

// 레시피 이름에는 파일 이름에 쓸 수 없는 글자가 있다("Warp Totem: Farm"). frontend/src/itemImages.ts와 같은 규칙을 쓴다.
static string FileName(string id) => Regex.Replace(id, "[^A-Za-z0-9]+", "_");

static string FindRepoRoot()
{
    for (var dir = new DirectoryInfo(Directory.GetCurrentDirectory()); dir != null; dir = dir.Parent)
        if (File.Exists(Path.Combine(dir.FullName, "settings.gradle.kts"))) return dir.FullName;
    throw new InvalidOperationException("Run inside the repository.");
}

/// <summary>RGBA 이미지. Texture2D를 불러오려면 그래픽 장치가 필요해서 .xnb에서 바로 읽는다.</summary>
sealed record Sheet(int Width, int Height, byte[] Pixels)
{
    public bool IsEmpty => !Pixels.Where((_, i) => i % 4 == 3).Any(alpha => alpha != 0);

    public static Sheet Load(string path)
    {
        using var file = File.OpenRead(path);
        using var header = new BinaryReader(file);
        if (new string(header.ReadChars(3)) != "XNB") throw new InvalidDataException($"{path} is not an .xnb file");
        header.ReadBytes(2); // 플랫폼, 버전
        var compressed = (header.ReadByte() & 0x80) != 0;
        var fileSize = header.ReadInt32();
        Stream body = file;
        if (compressed)
        {
            var size = header.ReadInt32();
            // MonoGame 자체의 디코더. internal이다.
            var decoder = typeof(ContentManager).Assembly.GetType("MonoGame.Framework.Utilities.LzxDecoderStream", throwOnError: true)!;
            body = (Stream)Activator.CreateInstance(decoder, file, size, fileSize - 14)!;
        }
        using var reader = new BinaryReader(body);
        for (var readers = reader.Read7BitEncodedInt(); readers > 0; readers--)
        {
            reader.ReadString();
            reader.ReadInt32();
        }
        reader.Read7BitEncodedInt(); // 공유 리소스
        reader.Read7BitEncodedInt(); // 에셋의 종류
        var format = reader.ReadInt32();
        if (format != 0) throw new InvalidDataException($"{path} has texture format {format}, not RGBA");
        var (width, height) = (reader.ReadInt32(), reader.ReadInt32());
        reader.ReadInt32(); // 밉맵. 첫 번째가 전체 이미지다
        var pixels = reader.ReadBytes(reader.ReadInt32());
        if (pixels.Length != width * height * 4) throw new InvalidDataException($"{path} is cut short");
        // 색은 알파가 곱해진 채 저장되어 있고, PNG에는 원래 색이 필요하다.
        for (var i = 0; i < pixels.Length; i += 4)
            if (pixels[i + 3] is > 0 and < 255 and var alpha)
                for (var c = i; c < i + 3; c++)
                    pixels[c] = (byte)Math.Min(255, pixels[c] * 255 / alpha);
        return new Sheet(width, height, pixels);
    }

    public Sheet Crop(int x, int y, int width, int height)
    {
        if (x + width > Width || y + height > Height) throw new InvalidDataException("the sprite is outside its sheet");
        var result = new byte[width * height * 4];
        for (var row = 0; row < height; row++)
            Array.Copy(Pixels, ((y + row) * Width + x) * 4, result, row * width * 4, width * 4);
        return new Sheet(width, height, result);
    }

    public byte[] ToPng()
    {
        var header = new byte[13];
        BinaryPrimitives.WriteInt32BigEndian(header, Width);
        BinaryPrimitives.WriteInt32BigEndian(header.AsSpan(4), Height);
        (header[8], header[9]) = (8, 6); // 채널마다 8비트, RGBA
        using var data = new MemoryStream();
        using (var zlib = new ZLibStream(data, CompressionLevel.SmallestSize, leaveOpen: true))
            for (var row = 0; row < Height; row++)
            {
                zlib.WriteByte(0); // 필터 없음
                zlib.Write(Pixels, row * Width * 4, Width * 4);
            }
        using var png = new MemoryStream();
        png.Write([0x89, (byte)'P', (byte)'N', (byte)'G', 0x0D, 0x0A, 0x1A, 0x0A]);
        Chunk(png, "IHDR", header);
        Chunk(png, "IDAT", data.ToArray());
        Chunk(png, "IEND", []);
        return png.ToArray();
    }

    private static void Chunk(Stream png, string type, byte[] data)
    {
        byte[] body = [.. System.Text.Encoding.ASCII.GetBytes(type), .. data];
        var number = new byte[4];
        BinaryPrimitives.WriteInt32BigEndian(number, data.Length);
        png.Write(number);
        png.Write(body);
        var crc = 0xFFFFFFFFu;
        foreach (var b in body)
        {
            crc ^= b;
            for (var bit = 0; bit < 8; bit++) crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
        }
        BinaryPrimitives.WriteUInt32BigEndian(number, ~crc);
        png.Write(number);
    }
}
