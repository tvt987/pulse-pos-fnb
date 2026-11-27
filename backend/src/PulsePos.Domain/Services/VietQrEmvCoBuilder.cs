using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

public static partial class VietQrEmvCoBuilder
{
    public const string DefaultBankBin = "970407";
    public const string DefaultAccountNo = "19077742964012";
    public const string DefaultAccountName = "TRUONG VAN TINH";

    private static string Tlv(string tag, string value)
    {
        string length = value.Length.ToString("D2", CultureInfo.InvariantCulture);
        return $"{tag}{length}{value}";
    }

    /// <summary>
    /// Strips Vietnamese diacritics and unsafe characters so banking apps parse Tag 62-08 cleanly.
    /// Exact byte-for-byte parity with frontend vietQrEngine.ts.
    /// </summary>
    public static string SanitizeMemo(string? raw, int maxLength = 45)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;

        string replaced = raw.Replace('đ', 'd').Replace('Đ', 'D');
        string normalized = replaced.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);

        foreach (char c in normalized)
        {
            var category = CharUnicodeInfo.GetUnicodeCategory(c);
            if (category != UnicodeCategory.NonSpacingMark)
            {
                sb.Append(c);
            }
        }

        string ascii = NonAlnumRegex().Replace(sb.ToString(), " ");
        string collapsed = MultiSpaceRegex().Replace(ascii, " ").Trim().ToUpperInvariant();

        if (collapsed.Length > maxLength)
        {
            collapsed = collapsed[..maxLength].Trim();
        }
        return collapsed;
    }

    /// <summary>
    /// Standard EMVCo CRC-16/CCITT-FALSE (Polynomial 0x1021, Init 0xFFFF, no reflection, XorOut 0x0000).
    /// Known test vector: "123456789" -> "29B1".
    /// </summary>
    public static string ComputeCrc16CcittFalse(string payload)
    {
        ushort crc = 0xFFFF;
        foreach (char ch in payload)
        {
            crc ^= (ushort)((ch & 0xFF) << 8);
            for (int bit = 0; bit < 8; bit++)
            {
                if ((crc & 0x8000) != 0)
                {
                    crc = (ushort)((crc << 1) ^ 0x1021);
                }
                else
                {
                    crc = (ushort)(crc << 1);
                }
            }
        }

        return crc.ToString("X4", CultureInfo.InvariantCulture);
    }

    public static bool VerifyCrc16(string emvPayload)
    {
        if (string.IsNullOrEmpty(emvPayload) || emvPayload.Length < 12) return false;
        string body = emvPayload[..^4];
        string checksum = emvPayload[^4..].ToUpperInvariant();
        if (!body.EndsWith("6304", StringComparison.Ordinal)) return false;
        return string.Equals(ComputeCrc16CcittFalse(body), checksum, StringComparison.Ordinal);
    }

    public static VietQrPayloadResult Build(VietQrRequest request)
    {
        string rawBin = string.IsNullOrWhiteSpace(request.BankBin) ? DefaultBankBin : request.BankBin.Trim();
        string bankBin = DigitsOnlyRegex().Replace(rawBin, string.Empty);
        if (bankBin.Length != 6)
        {
            throw new ArgumentException("NAPAS Bank BIN must be exactly 6 numeric digits (e.g. 970407 for Techcombank).");
        }

        string accountNo = string.IsNullOrWhiteSpace(request.AccountNo)
            ? DefaultAccountNo
            : request.AccountNo.Trim();
        if (accountNo.Length < 4 || accountNo.Length > 32)
        {
            throw new ArgumentException("Bank account number must be between 4 and 32 characters.");
        }

        if (request.AmountVnd < 0)
        {
            throw new ArgumentException("AmountVnd must be zero or positive.");
        }

        string accountName = string.IsNullOrWhiteSpace(request.AccountName)
            ? DefaultAccountName
            : request.AccountName.Trim().ToUpperInvariant();

        string cleanMemo = SanitizeMemo(request.Memo, 45);
        bool isDynamic = request.AmountVnd > 0;

        string beneficiaryOrg = Tlv("00", bankBin) + Tlv("01", accountNo);
        string merchantAccountInfo =
            Tlv("00", "A000000727") +
            Tlv("01", beneficiaryOrg) +
            Tlv("02", "QRIBFTTA");

        var body = new StringBuilder();
        body.Append(Tlv("00", "01"));                        // Payload Format Indicator
        body.Append(Tlv("01", isDynamic ? "12" : "11"));     // 12 = Dynamic, 11 = Static
        body.Append(Tlv("38", merchantAccountInfo));         // NAPAS 247 VietQR AID
        body.Append(Tlv("53", "704"));                       // ISO 4217 VND
        if (isDynamic)
        {
            body.Append(Tlv("54", request.AmountVnd.ToString(CultureInfo.InvariantCulture)));
        }
        body.Append(Tlv("58", "VN"));                        // Country Code
        if (cleanMemo.Length > 0)
        {
            body.Append(Tlv("62", Tlv("08", cleanMemo)));    // Tag 62-08 Order Memo
        }
        body.Append("6304");                                 // CRC Tag + Length

        string bodyStr = body.ToString();
        string crc16 = ComputeCrc16CcittFalse(bodyStr);
        string fullPayload = bodyStr + crc16;

        var queryParts = new List<string>();
        if (isDynamic)
        {
            queryParts.Add($"amount={request.AmountVnd.ToString(CultureInfo.InvariantCulture)}");
        }
        if (cleanMemo.Length > 0)
        {
            queryParts.Add($"addInfo={Uri.EscapeDataString(cleanMemo)}");
        }
        if (accountName.Length > 0)
        {
            queryParts.Add($"accountName={Uri.EscapeDataString(accountName)}");
        }

        string liveUrl = $"https://img.vietqr.io/image/{bankBin}-{Uri.EscapeDataString(accountNo)}-compact2.png?{string.Join('&', queryParts)}";

        return new VietQrPayloadResult(
            BankBin: bankBin,
            AccountNo: accountNo,
            AccountName: accountName,
            AmountVnd: request.AmountVnd,
            SanitizedMemo: cleanMemo,
            IsDynamic: isDynamic,
            EmvPayload: fullPayload,
            Crc16: crc16,
            CrcValid: VerifyCrc16(fullPayload),
            LiveVietQrImageUrl: liveUrl);
    }

    [GeneratedRegex("[^a-zA-Z0-9\\s-]")]
    private static partial Regex NonAlnumRegex();

    [GeneratedRegex("\\s+")]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex("\\D")]
    private static partial Regex DigitsOnlyRegex();
}
