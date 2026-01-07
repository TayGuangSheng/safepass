function isPrintableAscii(value) {
    return /^[\x20-\x7E]+$/.test(value);
}
function stripNulls(value) {
    return value.replace(/\0+$/g, "");
}
export function normalizeCurrency(code) {
    const trimmed = code.trim();
    if (!trimmed) {
        throw new Error("Currency is required");
    }
    if (/^[A-Za-z0-9]{3}$/.test(trimmed)) {
        return trimmed.toUpperCase();
    }
    if (/^[A-Fa-f0-9]{40}$/.test(trimmed)) {
        return trimmed.toUpperCase();
    }
    if (!isPrintableAscii(trimmed)) {
        throw new Error("Currency must be printable ASCII");
    }
    if (trimmed.length > 20) {
        throw new Error("Currency too long for XRPL (max 20 bytes)");
    }
    const hex = Buffer.from(trimmed, "ascii").toString("hex").toUpperCase();
    return hex.padEnd(40, "0");
}
export function displayCurrency(code) {
    if (/^[A-Za-z0-9]{3}$/.test(code)) {
        return code.toUpperCase();
    }
    if (/^[A-Fa-f0-9]{40}$/.test(code)) {
        const ascii = stripNulls(Buffer.from(code, "hex").toString("ascii"));
        if (isPrintableAscii(ascii)) {
            return ascii;
        }
    }
    return code;
}
