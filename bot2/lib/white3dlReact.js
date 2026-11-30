'use strict';
// White3DL Core API channel-post react — POST /api/v1/chreact/single
// (White3DL Core v7.1.0, Team Red X / Abdul Rehman Rajpoot, Railway).
// Sent by him 2026-11-29; live-proven once: post 110 on channel
// 0029VbEDU2hJpe8ZtyvjfX3w got the reaction ~1 min after the call
// (post 360 on his own channel showed nothing at ~2 min — the API is a
// QUEUE, delivery is slow, and its reply is only a queue-accept).
//   POST https://web-production-a51190ef.up.railway.app/api/v1/chreact/single
//   X-API-Key: <WHITE3DL_API_KEY or 'redx'>  (the default key is public)
//   { "url": "<post link>", "emojis": "<emoji string>" }
//   -> { success: true, ok: true, message: "Premium Request Has Been
//      Submitted", postId, inviteCode }
// FIELD NAME CORRECTED 2026-11-29 ~09:31 PKT: the RedX portal docs
// (https://web-production-a51190ef.up.railway.app/, "WhatsApp Channel
// React", checked live 09:28-09:31 PKT) name the field "emojis"
// (plural, ONE string, e.g. "🔥❤️😂") — NOT "emoji". The first version
// sent { emoji: <first> }, an undocumented field the API most likely
// ignored, so post 110's landed reaction was probably the API's
// default emojis, not the 🫯 that was sent. Also note: the OpenAPI
// spec at /docs contains NO chreact endpoint at all, and /api/docs
// 404s — the portal homepage is the only chreact documentation.
// "count" (1-3500, test-form default 250) is deliberately NOT sent:
// its meaning/default on the server is unverified, and guessing a
// count could flood a post with hundreds of reactions.
// The API accepts ANY well-formed link with success:true — even a
// nonexistent post id — so it CANNOT validate a post, and success:true
// is a queue-accept, never a confirmed delivery. This module therefore
// returns { ok: true, queued: true } and the caller (commands/chr.js)
// must reply honestly: request sent, reaction lands in ~1-2 min.
// Key: WHITE3DL_API_KEY in Heroku Config Vars; falls back to the public
// default key 'redx' (a custom key can be generated via
// POST /api/v1/keys/generate). This module makes NO Baileys call.
const axios = require('axios');

const BASE_URL = 'https://web-production-a51190ef.up.railway.app';
const TIMEOUT_MS = 30000;
const DEFAULT_KEY = 'redx';
const CHANNEL_LINK_RE =
    /^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)(?:[/?#].*)?$/i;

function shortDetail(e) {
    if (!e) return '';
    if (e.response && e.response.data) {
        const d = e.response.data;
        if (typeof d === 'string') return d.slice(0, 120);
        if (d.message) return String(d.message).slice(0, 120);
        if (d.error) return String(d.error).slice(0, 120);
        return JSON.stringify(d).slice(0, 120);
    }
    return e.message ? String(e.message).slice(0, 120) : '';
}

// React to a channel post via the White3DL API (queue-accept).
// Returns { ok: true, queued: true } or { ok: false, code, detail }
// where code is one of: 'invalid' (not a channel message link, or a
// 400 from the API — e.g. an unsupported emoji like 🫯, which their list
// does not include yet), 'unauthorized' (401/403 — bad key),
// 'rate-limited' (429), 'server' (5xx or success:false),
// 'network' (unreachable/timeout).
async function reactViaWhite3dl(postLink, emojis) {
    const list = (Array.isArray(emojis) ? emojis : [emojis]).filter(Boolean);
    if (!list.length) return { ok: false, code: 'invalid', detail: 'No emojis provided.' };
    if (!CHANNEL_LINK_RE.test(String(postLink || '').trim())) {
        return { ok: false, code: 'invalid', detail: 'Not a channel message link.' };
    }
    const apiKey = process.env.WHITE3DL_API_KEY || DEFAULT_KEY;

    try {
        const { data } = await axios.post(BASE_URL + '/api/v1/chreact/single', {
            url: String(postLink).trim(), emojis: list.join(''),
        }, {
            timeout: TIMEOUT_MS,
            headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-API-Key': apiKey },
        });
        if (data && data.success) return { ok: true, queued: true, detail: data.message || 'Request submitted.' };
        return { ok: false, code: 'server', detail: shortDetail({ response: { data } }) || 'Reaction not accepted.' };
    } catch (e) {
        const status = e && e.response ? e.response.status : 0;
        if (status === 400) return { ok: false, code: 'invalid', detail: shortDetail(e) || 'Invalid request.' };
        if (status === 401 || status === 403) return { ok: false, code: 'unauthorized', detail: shortDetail(e) || 'Key rejected.' };
        if (status === 429) return { ok: false, code: 'rate-limited', detail: shortDetail(e) || 'Daily quota spent.' };
        if (status >= 500) return { ok: false, code: 'server', detail: shortDetail(e) || 'API error.' };
        return { ok: false, code: 'network', detail: shortDetail(e) || 'Could not reach White3DL API.' };
    }
}

module.exports = { reactViaWhite3dl };
