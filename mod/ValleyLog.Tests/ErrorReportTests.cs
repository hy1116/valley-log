using System;
using System.Text.RegularExpressions;
using ValleyLog.Sync;
using Xunit;

namespace ValleyLog.Tests
{
    public class ErrorReportTests
    {
        private sealed class Odd<T> : Exception
        {
            public Odd(string message, Exception? inner = null) : base(message, inner) { }
        }

        private static Exception Thrown(Func<Exception> make)
        {
            try { throw make(); }
            catch (Exception e) { return e; }
        }

        private static ErrorReport Report(Exception e, string? home = null) => ErrorReport.Create(e, "1.9.0", "4.1.0", "1.6.15", "Windows", home);

        [Fact]
        public void LeavesOutUserFoldersAndKeys()
        {
            ErrorReport report = Report(new Exception(
                @"C:\Users\Jane Doe\mods\a.json and /home/jane/b and D:\Jane\games\c with vl_abc-DEF_1"), @"D:\Jane");

            Assert.Equal(@"C:\Users\…\mods\a.json and /home/…/b and ~\games\c with vl_…", report.Message);
            Assert.DoesNotContain("Jane", report.ToJson(), StringComparison.OrdinalIgnoreCase);
        }

        [Fact]
        public void StackHasInnerErrorsButNoMessages()
        {
            Exception inner = Thrown(() => new InvalidOperationException("secret inner"));
            ErrorReport report = Report(Thrown(() => new Exception("secret outer", inner)));

            Assert.Contains(nameof(Thrown), report.Stack);
            Assert.Contains("--- System.InvalidOperationException", report.Stack);
            Assert.DoesNotContain("secret", report.Stack);
            // 이 테스트를 빌드한 PC의 폴더도 남지 않는다.
            Assert.DoesNotMatch(@"(?i)[\\/](users|home)[\\/]+[^…]", report.Stack);
        }

        /// <summary>서버의 ModErrorController.ModError가 받는 형식.</summary>
        [Fact]
        public void FitsTheServersLimits()
        {
            ErrorReport report = ErrorReport.Create(new Odd<(int, string)>(new string('m', 5000)), "1.9.0 beta/" + new string('1', 50),
                new string('s', 50), null, new string('o', 500));

            Assert.Matches(new Regex(@"^[\w.+`<>\[\], ]{1,200}$"), report.Type);
            Assert.Matches(new Regex(@"^[\w.+-]{1,32}$"), report.ModVersion);
            Assert.Equal(1000, report.Message!.Length);
            Assert.Equal(32, report.SmapiVersion!.Length);
            Assert.Null(report.GameVersion);
            Assert.Equal(100, report.Os!.Length);
        }

        [Fact]
        public void SendsTheSameErrorOnce()
        {
            var filter = new ErrorFilter();
            var first = new ErrorReport("A", "1", "stack", "1.9.0", null, null, null);

            Assert.True(filter.ShouldSend(first));
            Assert.False(filter.ShouldSend(first with { Message = "2" }));
            Assert.True(filter.ShouldSend(first with { Stack = "other" }));
            for (int i = 2; i < ErrorFilter.MaxPerSession; i++)
                Assert.True(filter.ShouldSend(first with { Stack = "s" + i }));
            Assert.False(filter.ShouldSend(first with { Stack = "one too many" }));
        }
    }
}
