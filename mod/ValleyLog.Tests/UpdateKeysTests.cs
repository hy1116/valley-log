using ValleyLog.Sync;
using Xunit;

namespace ValleyLog.Tests
{
    public class UpdateKeysTests
    {
        [Theory]
        [InlineData(1915, "Nexus:1915")]
        [InlineData(1915, "GitHub:Pathoschild/StardewMods", " nexus : 1915@Content ")]
        [InlineData(2, "Nexus:-1", "Nexus:2")]
        [InlineData(null, "Nexus:???", "Nexus:0", "Nexus", "ModDrop:123", "")]
        [InlineData(null)]
        public void ReadsNexusId(int? expected, params string[] keys)
        {
            Assert.Equal(expected, UpdateKeys.NexusId(keys));
        }

        [Fact]
        public void NoKeysMeansNoId()
        {
            Assert.Null(UpdateKeys.NexusId(null));
        }
    }
}
