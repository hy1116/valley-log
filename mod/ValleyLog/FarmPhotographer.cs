using System;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using SkiaSharp;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Mods;
using ValleyLog.Sync;

namespace ValleyLog
{
    /// <summary>
    /// 게임 속 하루에 한 번, 플레이어가 낮에 농장에 있을 때 농장 전체를 찍어 JPEG로 넘긴다.
    /// 게임의 스크린샷 기능은 다 찍어 파일로 저장할 때까지 게임을 멈추므로 쓰지 않는다. 같은 방법으로 그리되
    /// 한 틱에 한 조각씩 그리고, 압축은 백그라운드에서 한다. 파일은 남기지 않는다.
    /// </summary>
    internal sealed class FarmPhotographer
    {
        /// <summary>한 번에 그리는 조각의 한 변(게임 픽셀). 게임의 스크린샷 기능과 같다.</summary>
        private const int ChunkSize = 2048;
        /// <summary>사진의 긴 쪽(픽셀). 서버의 한도(FarmPhotos.MAX_SIDE)와 같다.</summary>
        private const int MaxSide = 2048;
        private const int JpegQuality = 80;
        /// <summary>농장에 들어서거나 하루가 시작된 직후의 화면 전환을 피한다.</summary>
        private const int SettleSeconds = 3;

        private readonly IReflectionHelper reflection;
        private readonly IMonitor monitor;
        private readonly Action<byte[], GameDate> taken;
        private readonly Action<Exception> failed;
        private Shot? shot;
        private int readySeconds;
        /// <summary>마지막으로 찍은 날. 같은 날에는 다시 찍지 않는다.</summary>
        private (ulong Save, int Day)? lastDay;
        private bool broken;

        /// <param name="taken">사진이 준비되면 백그라운드 스레드에서 부른다.</param>
        /// <param name="failed">찍거나 압축하다 오류가 나면 부른다. 백그라운드 스레드일 수 있다.</param>
        public FarmPhotographer(IReflectionHelper reflection, IMonitor monitor, Action<byte[], GameDate> taken, Action<Exception> failed)
        {
            this.reflection = reflection;
            this.monitor = monitor;
            this.taken = taken;
            this.failed = failed;
        }

        /// <summary>1초마다 부른다. 오늘 사진이 없고 찍을 만한 때가 잠시 이어지면 찍기 시작한다.</summary>
        public void CheckEverySecond()
        {
            if (broken || shot != null)
                return;
            var today = (Game1.uniqueIDForThisGame, Game1.Date.TotalDays);
            readySeconds = lastDay != today && CanStart() ? readySeconds + 1 : 0;
            if (readySeconds < SettleSeconds)
                return;
            readySeconds = 0;
            lastDay = today;
            shot = new Shot(Game1.currentLocation);
        }

        /// <summary>틱마다 부른다. 찍는 중이면 한 조각을 그린다.</summary>
        public void Tick()
        {
            if (shot == null)
                return;
            try
            {
                if (!Context.IsWorldReady || Game1.currentLocation != shot.Location || Game1.eventUp)
                {
                    // 도중에 농장을 떠났다. 돌아오면 처음부터 다시 찍는다.
                    Cancel();
                    lastDay = null;
                    return;
                }
                DrawNextChunk(shot);
                if (shot.Next < shot.Columns * shot.Rows)
                    return;
                Shot done = shot;
                Cancel();
                Task.Run(() => Finish(done));
            }
            catch (Exception e)
            {
                // 게임이나 다른 모드가 바뀌어 찍을 수 없다. 플레이에 지장이 없도록 게임을 다시 켤 때까지 그만둔다.
                broken = true;
                Cancel();
                monitor.Log($"Could not take the farm photo, so no photos are sent until the game restarts: {e}", LogLevel.Debug);
                failed(e);
            }
        }

        /// <summary>찍던 것을 버린다.</summary>
        public void Cancel()
        {
            shot?.Lightmap?.Dispose();
            shot = null;
        }

        private static bool CanStart()
        {
            // 화면을 나눠 쓰는 중에는 화면 영역이 달라서 찍지 않는다. 어두워지면 농장이 잘 보이지 않는다.
            return Context.CanPlayerMove && !Context.IsSplitScreen && !Game1.eventUp && !Game1.game1.takingMapScreenshot
                && Game1.currentLocation is Farm farm && farm.map != null
                && Game1.timeOfDay < Game1.getStartingToGetDarkTime(farm);
        }

        private void DrawNextChunk(Shot s)
        {
            int column = s.Next % s.Columns, row = s.Next / s.Columns;
            int x = column * s.Chunk, y = row * s.Chunk;
            int width = Math.Min(s.Chunk, s.Width - x), height = Math.Min(s.Chunk, s.Height - y);

            GraphicsDevice device = Game1.graphics.GraphicsDevice;
            IReflectedField<RenderTarget2D?> lightmap = reflection.GetField<RenderTarget2D?>(typeof(Game1), "_lightmap");
            IReflectedMethod draw = reflection.GetMethod(Game1.game1, "_draw");
            // SMAPI는 이 훅으로 다른 모드에 그리기 이벤트를 보낸다. 그대로 두면 모드의 안내 상자 같은 것이 조각마다 찍힌다.
            IReflectedField<ModHooks> hooks = reflection.GetField<ModHooks>(typeof(Game1), "hooks");

            RenderTarget2D? gameLightmap = lightmap.GetValue();
            ModHooks smapiHooks = hooks.GetValue();
            xTile.Dimensions.Rectangle viewport = Game1.viewport;
            float zoom = Game1.options.baseZoomLevel;
            bool hud = Game1.displayHUD;
            using var full = new RenderTarget2D(device, ChunkSize, ChunkSize);
            using var small = new RenderTarget2D(device, width, height);
            try
            {
                Game1.game1.takingMapScreenshot = true;
                Game1.options.baseZoomLevel = 1f;
                lightmap.SetValue(s.Lightmap);
                if (s.Lightmap == null)
                    reflection.GetMethod(typeof(Game1), "allocateLightmap").Invoke(ChunkSize, ChunkSize);

                Game1.viewport = new xTile.Dimensions.Rectangle(column * ChunkSize, row * ChunkSize, ChunkSize, ChunkSize);
                hooks.SetValue(new ModHooks());
                draw.Invoke(Game1.currentGameTime, full);

                device.SetRenderTarget(small);
                Game1.spriteBatch.Begin(SpriteSortMode.Deferred, BlendState.Opaque, SamplerState.LinearClamp,
                    DepthStencilState.Default, RasterizerState.CullNone);
                Game1.spriteBatch.Draw(full, Vector2.Zero, full.Bounds, Color.White, 0f, Vector2.Zero, s.Scale, SpriteEffects.None, 1f);
                Game1.spriteBatch.End();
            }
            finally
            {
                hooks.SetValue(smapiHooks);
                device.SetRenderTarget(null);
                s.Lightmap = lightmap.GetValue(); // 다음 조각에 다시 쓴다
                lightmap.SetValue(gameLightmap);
                Game1.viewport = viewport;
                Game1.options.baseZoomLevel = zoom;
                Game1.displayHUD = hud;
                Game1.game1.takingMapScreenshot = false;
            }

            var pixels = new Color[width * height];
            small.GetData(pixels);
            for (int line = 0; line < height; line++)
                Array.Copy(pixels, line * width, s.Pixels, (y + line) * s.Width + x, width);
            s.Next++;
        }

        private void Finish(Shot s)
        {
            try
            {
                taken(Encode(s), s.Date);
            }
            catch (Exception e)
            {
                monitor.Log($"Could not send the farm photo: {e}", LogLevel.Debug);
                failed(e);
            }
        }

        private static byte[] Encode(Shot s)
        {
            using var bitmap = new SKBitmap(s.Width, s.Height, SKColorType.Rgba8888, SKAlphaType.Opaque);
            byte[] bytes = MemoryMarshal.AsBytes(s.Pixels.AsSpan()).ToArray();
            Marshal.Copy(bytes, 0, bitmap.GetPixels(), bytes.Length);
            using SKImage image = SKImage.FromBitmap(bitmap);
            using SKData jpeg = image.Encode(SKEncodedImageFormat.Jpeg, JpegQuality);
            return jpeg.ToArray();
        }

        /// <summary>찍는 중인 사진.</summary>
        private sealed class Shot
        {
            public Shot(GameLocation location)
            {
                Location = location;
                Date = new GameDate(Game1.year, Game1.currentSeason, Game1.dayOfMonth);
                int mapWidth = location.map.DisplayWidth, mapHeight = location.map.DisplayHeight;
                // 조각이 픽셀에 딱 맞게 반씩만 줄인다.
                int divisor = 8;
                while (Math.Max(mapWidth, mapHeight) / divisor > MaxSide)
                    divisor *= 2;
                Scale = 1f / divisor;
                Chunk = ChunkSize / divisor;
                Width = mapWidth / divisor;
                Height = mapHeight / divisor;
                Columns = (Width + Chunk - 1) / Chunk;
                Rows = (Height + Chunk - 1) / Chunk;
                Pixels = new Color[Width * Height];
            }

            public GameLocation Location { get; }
            public GameDate Date { get; }
            public float Scale { get; }
            /// <summary>줄인 조각의 한 변.</summary>
            public int Chunk { get; }
            public int Width { get; }
            public int Height { get; }
            public int Columns { get; }
            public int Rows { get; }
            public Color[] Pixels { get; }
            public int Next { get; set; }
            public RenderTarget2D? Lightmap { get; set; }
        }
    }
}
