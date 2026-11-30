'use strict';
// Rin API channel-post react — the free-key alternative to Asitha found on
// GitHub (Neaterry6/broken-rch, https://apiii-xrina.my.id), wired into BOT 2
// .chr link mode on 2026-11-25 after Asitha started refusing every call
// with 403 'Strict Security: Blocked' (key is static, no refresh path;
// Omegatech /Fun/Rch delivery dead HTTP 500; chreact.princetechn.com DNS
// broken — Cloudflare Error 1000).
//   GET https://apiii-xrina.my.id/tools/rch?url=<post link>
//       &reaction=<emoji1,emoji2...>&apikey=<RIN_API_KEY>
//   -> { status: true/false, message, limit } — up to 4 emojis per call.
// RIN_API_KEY lives in Heroku Config Vars (his own key from apiii-xrina.my.id,
// free on registration). It is read per call, never logged.
// Limits are the API's own, not this module's: 1 reaction per device per
// 24h (server-side) + a Cloudflare Turnstile check on the send route — so
// a Rin failure does NOT mean the key is bad; the caller (commands/chr.js)
// falls through to Asitha, then Baileys, and says honestly which path won.
// This module makes NO Baileys call.
const axios = require('axios');

const BASE_URL = 'https://apiii-xrina.my.id';
const TIMEOUT_MS = 30000;
const MAX_EMOJIS = 4;
const CHANNEL_LINK_RE =
    /^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)(?:[/?#].*)?$/i;

function shortDetail(e) {
    if (!e) return '';
    if (e.response && e.response.data) {
        const d = e.response.data;
        if (typeof d === 'string') return d.slice(0, 120);
        if (d.message) return String(d.message).slice(0, 120);
        return JSON.stringify(d).slice(0, 120);
    }
    return e.message ? String(e.message).slice(0, 120) : '';
}

// React to a channel post via the Rin API.
// Returns { ok: true } or { ok: false, code, detail } where code is one of:
//   'no-key' (RIN_API_KEY not set), 'invalid' (not a channel message link),
//   'too-many' (>4 emojis), 'unauthorized' (401/403 — bad key),
//   'rate-limited' (429 — daily device quota spent),
//   'server' (5xx), 'network' (unreachable/timeout).
async function reactViaRin(postLink, emojis) {
    const list = (Array.isArray(emojis) ? emojis : [emojis]).filter(Boolean).slice(0, MAX_EMOJIS + 1);
    if (!list.length) return { ok: false, code: 'invalid', detail: 'No emojis provided.' };
    if (list.length > MAX_EMOJIS) return { ok: false, code: 'too-many', detail: 'Max 4 emojis allowed.' };
    if (!CHANNEL_LINK_RE.test(String(postLink || '').trim())) {
        return { ok: false, code: 'invalid', detail: 'Not a channel message link.' };
    }
    const apiKey = process.env.RIN_API_KEY;
    if (!apiKey) return { ok: false, code: 'no-key', detail: 'RIN_API_KEY is not set.' };

    try {
        const { data } = await axios.get(BASE_URL + '/tools/rch', {
            params: { url: String(postLink).trim(), reaction: list.join(','), apikey: apiKey },
            timeout: TIMEOUT_MS,
            headers: { Accept: 'application/json', 'User-Agent': 'broken-rch/1.0.0' },
        });
        if (data && data.status) return { ok: true, detail: data.message || 'Reaction sent.' };
        return { ok: false, code: 'server', detail: shortDetail({ response: { data } }) || 'Reaction not accepted.' };
    } catch (e) {
        const status = e && e.response ? e.response.status : 0;
        if (status === 401 || status === 403) return { ok: false, code: 'unauthorized', detail: shortDetail(e) || 'Key rejected.' };
        if (status === 429) return { ok: false, code: 'rate-limited', detail: shortDetail(e) || 'Daily quota spent.' };
        if (status >= 500) return { ok: false, code: 'server', detail: shortDetail(e) || 'API error.' };
        return { ok: false, code: 'network', detail: shortDetail(e) || 'Could not reach Rin API.' };
    }
}

module.exports = { reactViaRin, MAX_EMOJIS };
