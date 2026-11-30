// Shared stylish-font helpers for ITACHI UCHIHA.
// STYLE 2 "ROYAL" — picked by the owner 2026-11-15 (was Font 7 Bold
// Italic Sans before). toFont7() is the bot's main reply font, now
// BOLD SERIF; toFontScript() is the BOLD SCRIPT used for the bot name
// in the menu header. Both convert plain ASCII letters/digits to the
// Unicode font and leave everything else (emojis, punctuation, URLs,
// non-ASCII text) untouched. Callers must ONLY pass the bot's own static
// display text (headings, labels, captions, short replies) — NEVER pass
// URLs, phone numbers/JIDs, pairing codes, user input or API data through it.
function toFont7(text) {
    const out = [];
    for (const ch of String(text)) {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) out.push(String.fromCodePoint(0x1D400 + (c - 65)));
        else if (c >= 97 && c <= 122) out.push(String.fromCodePoint(0x1D41A + (c - 97)));
        else if (c >= 48 && c <= 57) out.push(String.fromCodePoint(0x1D7CE + (c - 48)));
        else out.push(ch);
    }
    return out.join('');
}

function toFontScript(text) {
    const out = [];
    for (const ch of String(text)) {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) out.push(String.fromCodePoint(0x1D4D0 + (c - 65)));
        else if (c >= 97 && c <= 122) out.push(String.fromCodePoint(0x1D4EA + (c - 97)));
        else out.push(ch);
    }
    return out.join('');
}

// Small caps (Ghosts menu): commands + header labels. Same map as the
// pasted Ghosts-xd plugin — 's' and 'x' have no small-caps glyph and stay
// plain. Letters only; digits/punctuation pass through untouched.
function toSmallCaps(text) {
    const map = { a: '\u1D00', b: '\u0299', c: '\u1D04', d: '\u1D05', e: '\u1D07', f: '\u0493', g: '\u0262', h: '\u029C', i: '\u026A', j: '\u1D0A', k: '\u1D0B', l: '\u029F', m: '\u1D0D', n: '\u0274', o: '\u1D0F', p: '\u1D18', q: '\u01EB', r: '\u0280', s: 's', t: '\u1D1B', u: '\u1D1C', v: '\u1D20', w: '\u1D21', x: 'x', y: '\u028F', z: '\u1D22' };
    return String(text).split('').map((ch) => {
        const low = ch.toLowerCase();
        return map[low] !== undefined ? map[low] : ch;
    }).join('');
}

module.exports = { toFont7, toFontScript, toSmallCaps };
