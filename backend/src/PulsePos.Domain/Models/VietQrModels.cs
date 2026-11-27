namespace PulsePos.Domain.Models;

public sealed record VietQrRequest(
    string? BankBin,
    string? AccountNo,
    string? AccountName,
    long AmountVnd,
    string? Memo
);

public sealed record VietQrPayloadResult(
    string BankBin,
    string AccountNo,
    string AccountName,
    long AmountVnd,
    string SanitizedMemo,
    bool IsDynamic,
    string EmvPayload,
    string Crc16,
    bool CrcValid,
    string LiveVietQrImageUrl
);
