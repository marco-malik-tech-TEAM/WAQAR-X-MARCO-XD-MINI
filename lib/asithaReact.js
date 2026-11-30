'use strict';
// Asitha API channel-post react — the V2 .rch chain (drenox.js ~7511),
// ported to BOT 2 for .chr link mode (2026-11-25, his order:
// "YAHI PLUGIN BOT 2 MAIN BHI LAGA DO OR US KA COMMAND (.CHR) RAKHNA").
//   1. Recaptcha token from the Omegatech solver (api.omegatech.app first,
//      dixonomega mirror as fallback — the mirror is DOWN since 2026-11-23,
//      which is why V2 .rch used to die with 'Recaptcha bypass failed').
//   2. POST back.asitha.top/api/user/get-temp-token { recaptcha_token }
//      with Bearer ASITHA_JWT -> temp API key.
//   3. POST back.asitha.top/api/channel/react-to-post?apiKey=<temp>
//      { post_link, reacts } -> the reaction lands via Asitha's backend.
// ASITHA_JWT lives in Heroku Config Vars (his own key from asitha.top,
// ~7-day life, refresh needs no push). It is read per call, never logged.
// This module makes NO Baileys call — the caller (commands/chr.js) falls
// back to the Baileys react when this fails, so .chr never gets worse.
const axios = require('axios');

const BACKEND = 'https://back.asitha.top/api';
const SITEKEY = '6LemKk8sAAAAAH5PB3f1EspbMlXjtwv5C8tiMHSm';
const RECAPTCHA_HOSTS = [
    'https://api.omegatech.app/api/tools/recaptcha-v3',
    'https://omegatech-api.dixonomega.tech/api/tools/recaptcha-v3',
];
const SOLVER_TIMEOUT_MS = 20000;
const MAX_EMOJIS = 4;

async function getRecaptchaToken() {
    let lastErr = null;
    for (const solverUrl of RECAPTCHA_HOSTS) {
        try {
            const { data } = await axios.get(solverUrl, {
                params: { sitekey: SITEKEY, url: BACKEND, use_enterprise: 'false' },
                timeout: SOLVER_TIMEOUT_MS,
            });
            if (data && data.success && data.token) return data.token;
            lastErr = new Error('Recaptcha bypass failed (' + solverUrl + ': no token)');
        } catch (e) {
            lastErr = e;
            console.error('[asitha] recaptcha solver failed:', solverUrl, e && e.message ? e.message : e);
        }
    }
    throw lastErr || new Error('Recaptcha bypass failed');
}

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

// React to a channel post via the Asitha API.
// emojis: array of emoji strings (max 4 — Asitha's limit, same as V2 .rch).
// Returns { ok: true } or { ok: false, code, detail } where code is one of:
//   'no-key' (ASITHA_JWT not set), 'solver' (both recaptcha hosts failed),
//   'temp-token' (Asitha refused the temp key — usually an expired/invalid JWT),
//   'react' (the react call itself failed).
async function reactViaAsitha(postLink, emojis) {
    const list = (Array.isArray(emojis) ? emojis : [emojis]).filter(Boolean).slice(0, MAX_EMOJIS);
    if (!list.length) return { ok: false, code: 'react', detail: 'No emojis provided.' };
    const userJwt = process.env.ASITHA_JWT;
    if (!userJwt) return { ok: false, code: 'no-key', detail: 'ASITHA_JWT is not set.' };

    let token;
    try {
        token = await getRecaptchaToken();
    } catch (e) {
        return { ok: false, code: 'solver', detail: shortDetail(e) || 'Recaptcha bypass failed.' };
    }

    let tempKey;
    try {
        const { data } = await axios.post(
            BACKEND + '/user/get-temp-token',
            { recaptcha_token: token },
            { headers: { Authorization: 'Bearer ' + userJwt, 'Content-Type': 'application/json' } }
        );
        tempKey = data && data.token;
        if (!tempKey) return { ok: false, code: 'temp-token', detail: 'Temp API key failed.' };
    } catch (e) {
        return { ok: false, code: 'temp-token', detail: shortDetail(e) || 'Temp API key failed.' };
    }

    try {
        const res = await axios.post(
            BACKEND + '/channel/react-to-post?apiKey=' + encodeURIComponent(tempKey),
            { post_link: postLink, reacts: list.join(',') },
            { headers: { Authorization: 'Bearer ' + userJwt, 'Content-Type': 'application/json' } }
        );
        if (res.status < 200 || res.status >= 300) {
            return { ok: false, code: 'react', detail: 'Failed to send reaction.' };
        }
    } catch (e) {
        return { ok: false, code: 'react', detail: shortDetail(e) || 'Failed to send reaction.' };
    }
    return { ok: true };
}

module.exports = { getRecaptchaToken, reactViaAsitha, MAX_EMOJIS };
