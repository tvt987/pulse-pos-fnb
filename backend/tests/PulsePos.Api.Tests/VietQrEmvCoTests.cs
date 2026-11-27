using PulsePos.Domain.Models;
using PulsePos.Domain.Services;
using Xunit;

namespace PulsePos.Api.Tests;

public sealed class VietQrEmvCoTests
{
    [Fact]
    public void ComputeCrc16CcittFalse_MatchesStandardKnownVector()
    {
        // Standard CCITT-FALSE check value for ASCII "123456789" is 0x29B1
        Assert.Equal("29B1", VietQrEmvCoBuilder.ComputeCrc16CcittFalse("123456789"));
    }

    [Fact]
    public void Build_GeneratesVerifiedDynamicTechcombankEmvCoPayload()
    {
        var result = VietQrEmvCoBuilder.Build(new VietQrRequest(
            BankBin: "970407",
            AccountNo: "19077742964012",
            AccountName: "TRUONG VAN TINH",
            AmountVnd: 264_384,
            Memo: "PULSEPOS Q1NH POS1049 T01"));

        Assert.True(result.IsDynamic);
        Assert.True(result.CrcValid);
        Assert.Equal(4, result.Crc16.Length);
        Assert.StartsWith("000201010212", result.EmvPayload);
        Assert.Contains("A000000727", result.EmvPayload);
        Assert.Contains("970407", result.EmvPayload);
        Assert.Contains("19077742964012", result.EmvPayload);
        Assert.Contains("5303704", result.EmvPayload);
        Assert.Contains("5406264384", result.EmvPayload);
        Assert.Contains("5802VN", result.EmvPayload);
        Assert.Contains("PULSEPOS Q1NH POS1049 T01", result.EmvPayload);
        Assert.EndsWith("6304" + result.Crc16, result.EmvPayload);
        Assert.True(VietQrEmvCoBuilder.VerifyCrc16(result.EmvPayload));
    }

    [Fact]
    public void SanitizeMemo_StripsVietnameseDiacriticsAndEnforcesAscii()
    {
        string sanitized = VietQrEmvCoBuilder.SanitizeMemo("Đơn Bàn 05 — Cà Phê Sữa Đá #1050!");
        Assert.Equal("DON BAN 05 CA PHE SUA DA 1050", sanitized);
    }

    [Fact]
    public void Build_StaticQrUsesPointOfInitiation11AndTamperedCrcFailsVerification()
    {
        var staticQr = VietQrEmvCoBuilder.Build(new VietQrRequest(
            BankBin: "970407",
            AccountNo: "19077742964012",
            AccountName: "TRUONG VAN TINH",
            AmountVnd: 0,
            Memo: null));

        Assert.False(staticQr.IsDynamic);
        Assert.StartsWith("000201010211", staticQr.EmvPayload);
        Assert.True(VietQrEmvCoBuilder.VerifyCrc16(staticQr.EmvPayload));

        string tampered = staticQr.EmvPayload[..^1] + (staticQr.Crc16[^1] == 'F' ? '0' : 'F');
        Assert.False(VietQrEmvCoBuilder.VerifyCrc16(tampered));
    }
}
