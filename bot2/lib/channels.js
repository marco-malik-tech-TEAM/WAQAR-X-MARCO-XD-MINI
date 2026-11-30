// ============================================
// 🔥 NEWSLETTER CHANNELS - ITACHI UCHIHA
// Bot lagany kay baad apne channels auto-join
// kare, aur channel ki HAR post par auto-react.
// (SUPERMAN-MD wali lib/newsletters.js + main.js
//  ki follow/react wali logic jaisi hi.)
//
// Channels: MAIN, BACKUP, 3rd (OTP) + JUTT X LEGEND-MD + Rahman Tech
// + new channel (invite 0029Vb8u3MJ2f3EQzoAuQT2d, added 2026-11-19)
// + new channel 2 (invite 0029VarfjW04tRrmwfb8x306, added 2026-11-21)
// + MUZZAMIL-xD (120363403831162407, added 2026-11-24 on his order)
// + new channel 3 (invite 0029Vb9mRB81CYoMDpLQJB1J, added 2026-11-27 on his order)
// (9 total). The "unknown 4th channel" (120363410287735062) turned out
// to BE Rahman Tech — the invite resolves to that JID (proven live
// 2026-11-17 ~23:49: /diag follows showed it after resolve). So it is
// followed via resolveRahmanChannel, and it MUST NOT sit in
// unfollowJids (that unfollowed it on every connect). Band karna ho to Heroku main CHANNEL_AUTO_REACT=false
// (react band) ya CHANNEL_AUTO_FOLLOW=false (follow band).
//
// DIAG (2026-11-14): follow/react ka har step
// /diag -> channels main nazar aata hai — follow
// OK/FAIL (per channel), postsSeen, reactsOk/Fail,
// lastReactError. Follow ab har channel par 3 dafa
// retry karta hai (pehle 1 fail = chup chaap khatam).
// ============================================
'use strict';

const FollowChannelJids = [
    "120363413544165806@newsletter", // SUPERMAN-MD (main) — https://whatsapp.com/channel/0029VbE1PSOGzzKS8DCvLM32
    "120363431502967538@newsletter", // SUPERMAN-MD BACKUP — https://whatsapp.com/channel/0029VbDvLnID8SE1POf9pk0B
    "120363429766891287@newsletter", // 3rd channel — https://whatsapp.com/channel/0029VbDLiOUEwEjr6LtxG63Z
    "120363408889305883@newsletter",  // JUTT X LEGEND-MD channel — added 2026-11-16 on his order
    "120363403831162407@newsletter"   // MUZZAMIL-xD — https://whatsapp.com/channel/0029Vb6Qyym7YSd3VRCxxQ1B, added 2026-11-24 on his order
    // Rahman Tech channel joins below via invite-code resolution
    // (its JID is resolved at runtime — see resolveRahmanChannel).
];

// Channels to unfollow on connect: EMPTY since 2026-11-17 ~23:50.
// It used to hold 120363410287735062 (the "unknown 4th channel",
// removed on his order) — but /diag on the live deploy proved the
// Rahman invite resolves to THAT SAME JID, so keeping it here made
// every session follow Rahman and then immediately unfollow it.
// Left as an empty list (not deleted) so a future removal is one line.
const unfollowJids = [];

// Rahman Tech channel (RAHMAN-MD official, 1K followers) —
// added 2026-11-17 on his order. Invite code, NOT a hardcoded JID:
// the JID is resolved at connect via newsletterMetadata('invite', ...)
// (same pattern as the JUTT bot's channels.js and .cid). Resolved once
// per process and pushed into FollowChannelJids, so follow + auto-react
// both cover it.
const RAHMAN_CHANNEL_INVITE = '0029Vb8JkYR4NVidPLr3h60f';
let rahmanResolved = null;

async function resolveRahmanChannel(sock) {
    if (rahmanResolved) return rahmanResolved;
    try {
        const meta = await sock.newsletterMetadata('invite', RAHMAN_CHANNEL_INVITE);
        if (meta && meta.id) {
            rahmanResolved = meta.id;
            if (!FollowChannelJids.includes(meta.id)) FollowChannelJids.push(meta.id);
            console.log(`[channels] Resolved Rahman Tech channel: ${meta.id}`);
            return meta.id;
        }
        console.log('[channels] Rahman channel resolve: no id in metadata');
    } catch (e) {
        console.log('[channels] Rahman channel resolve failed:', e && e.message ? e.message : e);
    }
    return null;
}

// New channel — added 2026-11-19 on his order
// (https://whatsapp.com/channel/0029Vb8u3MJ2f3EQzoAuQT2d).
// Invite code, NOT a hardcoded JID: the JID is resolved at connect via
// newsletterMetadata('invite', ...) (same pattern as Rahman Tech).
// Resolved once per process and pushed into FollowChannelJids, so follow
// + auto-react both cover it. The live resolve log prints the channel
// name (meta.name) so the name is confirmed from the server after deploy.
const NEW_CHANNEL_INVITE = '0029Vb8u3MJ2f3EQzoAuQT2d';
let newChannelResolved = null;

async function resolveNewChannel(sock) {
    if (newChannelResolved) return newChannelResolved;
    try {
        const meta = await sock.newsletterMetadata('invite', NEW_CHANNEL_INVITE);
        if (meta && meta.id) {
            newChannelResolved = meta.id;
            if (!FollowChannelJids.includes(meta.id)) FollowChannelJids.push(meta.id);
            console.log(`[channels] Resolved new channel: ${meta.id} (${meta.name || '?'})`);
            return meta.id;
        }
        console.log('[channels] New channel resolve: no id in metadata');
    } catch (e) {
        console.log('[channels] New channel resolve failed:', e && e.message ? e.message : e);
    }
    return null;
}

// New channel 2 — added 2026-11-21 on his order
// (https://whatsapp.com/channel/0029VarfjW04tRrmwfb8x306).
// Invite code, NOT a hardcoded JID: the JID is resolved at connect via
// newsletterMetadata('invite', ...) (same pattern as Rahman Tech / new channel).
// Resolved once per process and pushed into FollowChannelJids, so follow
// + auto-react both cover it. The live resolve log prints the channel
// name (meta.name) so the name is confirmed from the server after deploy.
const NEW2_CHANNEL_INVITE = '0029VarfjW04tRrmwfb8x306';
let new2ChannelResolved = null;

async function resolveNew2Channel(sock) {
    if (new2ChannelResolved) return new2ChannelResolved;
    try {
        const meta = await sock.newsletterMetadata('invite', NEW2_CHANNEL_INVITE);
        if (meta && meta.id) {
            new2ChannelResolved = meta.id;
            if (!FollowChannelJids.includes(meta.id)) FollowChannelJids.push(meta.id);
            console.log(`[channels] Resolved new channel 2: ${meta.id} (${meta.name || '?'})`);
            return meta.id;
        }
        console.log('[channels] New channel 2 resolve: no id in metadata');
    } catch (e) {
        console.log('[channels] New channel 2 resolve failed:', e && e.message ? e.message : e);
    }
    return null;
}

// New channel 3 — added 2026-11-27 on his order
// (https://whatsapp.com/channel/0029Vb9mRB81CYoMDpLQJB1J).
// Invite code, NOT a hardcoded JID: the JID is resolved at connect via
// newsletterMetadata('invite', ...) (same pattern as Rahman Tech / new channel / new channel 2).
// Resolved once per process and pushed into FollowChannelJids, so follow
// + auto-react both cover it. The live resolve log prints the channel
// name (meta.name) so the name is confirmed from the server after deploy.
const NEW3_CHANNEL_INVITE = '0029Vb9mRB81CYoMDpLQJB1J';
let new3ChannelResolved = null;

async function resolveNew3Channel(sock) {
    if (new3ChannelResolved) return new3ChannelResolved;
    try {
        const meta = await sock.newsletterMetadata('invite', NEW3_CHANNEL_INVITE);
        if (meta && meta.id) {
            new3ChannelResolved = meta.id;
            if (!FollowChannelJids.includes(meta.id)) FollowChannelJids.push(meta.id);
            console.log(`[channels] Resolved new channel 3: ${meta.id} (${meta.name || '?'})`);
            return meta.id;
        }
        console.log('[channels] New channel 3 resolve: no id in metadata');
    } catch (e) {
        console.log('[channels] New channel 3 resolve failed:', e && e.message ? e.message : e);
    }
    return null;
}

const REACT_EMOJIS = [
    "🤍", "🥰", "🪸", "🖤", "❄️", "🌊", "💚", "💛", "🧡", "❤",
    "❄️", "⚜️", "〽️", "🍫", "🍧", "🍨", "🍷", "🥃", "😘",
    "🤡", "🤤", "🤠", "🔥", "👑", "💯", "😍", "🍀", "✨", "🎉"
];

// ---- Diagnostics (in-memory, /diag se parha jata hai) ----
const channelDiag = {
    follows: {},        // jid -> { ok, fail, lastError, lastAt }
    postsSeen: 0,
    reactsOk: 0,
    reactsFail: 0,
    lastPost: null,     // { channel, serverId, at }
    lastReactError: null, // { channel, serverId, error, at }
    lastFollowAt: null,
    omegatech: { ok: 0, fail: 0, lastError: null, lastAt: null } // external VIP react API (added 2026-11-24)
};

function noteFollow(jid, ok, err) {
    const prev = channelDiag.follows[jid] || { ok: 0, fail: 0, lastError: null, lastAt: null };
    if (ok) prev.ok += 1; else prev.fail += 1;
    prev.lastError = ok ? null : (err ? String(err.message || err) : 'unknown');
    prev.lastAt = new Date().toISOString();
    channelDiag.follows[jid] = prev;
    channelDiag.lastFollowAt = prev.lastAt;
}

function getChannelDiag() {
    return JSON.parse(JSON.stringify(channelDiag));
}

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}

// Socket ka number (kis session ne follow/react kiya —
// /diag aur logs se pata chalta hai ke hamesha ek hi
// session react karta hai ya alag alag).
function sockNumber(sock) {
    try {
        const id = sock && sock.user && sock.user.id;
        if (!id) return null;
        const n = String(id).split(':')[0].split('@')[0].replace(/\D/g, '');
        return n || null;
    } catch (_) {
        return null;
    }
}

// Ek channel ko follow karo — 3 dafa retry (socket abhi
// khula ho to pehli koshish fail ho sakti hai).
async function followOne(sock, njid) {
    const by = sockNumber(sock);
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            await sock.newsletterFollow(njid);
            console.log(`[channels] Follow OK: ${njid} via ${by || '?'} (attempt ${attempt})`);
            noteFollow(njid, true, null);
            return true;
        } catch (e) {
            lastErr = e;
            console.log(`[channels] Follow FAIL: ${njid} via ${by || '?'} attempt ${attempt}/3: ${e && e.message ? e.message : e}`);
            if (attempt < 3) await sleep(1000);
        }
    }
    noteFollow(njid, false, lastErr);
    return false;
}

async function followNewsletter(sock) {
    try {
        if (process.env.CHANNEL_AUTO_FOLLOW === 'false') return;
        await resolveRahmanChannel(sock);
        await resolveNewChannel(sock);
        await resolveNew2Channel(sock);
        await resolveNew3Channel(sock);
        for (const njid of FollowChannelJids) {
            await followOne(sock, njid);
        }
    } catch (err) {
        console.log("[channels] Follow Error:", err.message);
    }
}

async function UnfollowNewsletter(sock) {
    try {
        for (const jids of unfollowJids) {
            try {
                await sock.newsletterUnfollow(jids);
                console.log(`[channels] Unfollowed: ${jids}`);
            } catch (err) {
                console.log(`[channels] Failed to unfollow ${jids}:`, err.message);
            }
        }
    } catch (err) {
        console.log("[channels] Unfollow Error:", err.message);
    }
}

async function reactToChannel(conn, channelJid, postId, emoji) {
    const by = sockNumber(conn);
    try {
        try {
            await conn.newsletterReactMessage(channelJid, postId.toString(), emoji);
            console.log(`[channels] Reacted ${emoji} via newsletterReactMessage by ${by || '?'}`);
            return true;
        } catch (e1) {
            try {
                const botJid = conn.user && conn.user.id;
                await conn.sendMessage(channelJid, {
                    react: {
                        text: emoji,
                        key: {
                            remoteJid: channelJid,
                            id: postId.toString(),
                            participant: botJid
                        }
                    }
                });
                console.log(`[channels] Reacted ${emoji} via normal react by ${by || '?'}`);
                return true;
            } catch (e2) {
                console.log(`[channels] React error by ${by || '?'}:`, e2.message);
                return false;
            }
        }
    } catch (e) {
        console.log(`[channels] React error by ${by || '?'}:`, e.message);
        return false;
    }
}

// OmegaTech VIP reaction API (api.omegatech.app, keyless, no signup):
// GET /api/Fun/Rch?action=react&url=<channel post link>&emoji=<emoji>
// queues ONE external reaction on the post. Added 2026-11-24 on his order
// ("saaton channels mein ye lagni chahiye") — runs IN ADDITION to the
// Baileys react, never instead of it. Fail-open: when the API is down
// (HTTP 500 "fetch failed" on all keys as of 2026-11-24 10:53 PKT) the
// Baileys react still stands and nothing throws. Result lands in
// channelDiag.omegatech (visible in /diag).
async function omegatechReact(postLink, emoji) {
    try {
        const url = `https://api.omegatech.app/api/Fun/Rch?action=react&url=${encodeURIComponent(postLink)}&emoji=${encodeURIComponent(emoji)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
        const body = await res.json().catch(() => null);
        const ok = res.status === 200 && body && body.success === true;
        const rec = channelDiag.omegatech;
        if (ok) rec.ok += 1; else { rec.fail += 1; rec.lastError = `HTTP ${res.status}: ${(body && (body.error || body.message)) || 'no success'}`; }
        rec.lastAt = new Date().toISOString();
        console.log(`[channels] Omegatech react ${ok ? 'queued' : 'FAILED'}: ${postLink} ${emoji} (HTTP ${res.status})`);
        return ok;
    } catch (e) {
        const rec = channelDiag.omegatech;
        rec.fail += 1;
        rec.lastError = String(e && e.message ? e.message : e);
        rec.lastAt = new Date().toISOString();
        console.log('[channels] Omegatech react error:', rec.lastError);
        return false;
    }
}

// Ek channel post par auto-react — upsert handler se fire-and-forget call hoti hai.
// Sirf FollowChannelJids wale channels par; baaki sab ignore.
async function autoReactToChannelPost(sock, message) {
    try {
        if (process.env.CHANNEL_AUTO_REACT === 'false') return;
        const remoteJid = message && message.key && message.key.remoteJid;
        if (!remoteJid || !FollowChannelJids.includes(remoteJid)) return;
        const serverId = (message.key && (message.key.server_id || message.key.serverId)) || message.key.id;
        if (!serverId) return;
        const by = sockNumber(sock);
        channelDiag.postsSeen += 1;
        channelDiag.lastPost = { channel: remoteJid, serverId: String(serverId), by: by || null, at: new Date().toISOString() };
        const emoji = REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)];
        const ok = await reactToChannel(sock, remoteJid, serverId, emoji);
        if (ok) {
            channelDiag.reactsOk += 1;
        } else {
            channelDiag.reactsFail += 1;
            channelDiag.lastReactError = { channel: remoteJid, serverId: String(serverId), by: by || null, error: 'reactToChannel returned false (see logs)', at: new Date().toISOString() };
        }
        // OmegaTech VIP reaction (external, in addition to the Baileys
        // react above) — same post, same emoji. Fail-open by design.
        const postLink = `https://whatsapp.com/channel/${remoteJid.replace('@newsletter', '')}/${encodeURIComponent(String(serverId))}`;
        await omegatechReact(postLink, emoji);
    } catch (e) {
        channelDiag.reactsFail += 1;
        channelDiag.lastReactError = { channel: (message && message.key && message.key.remoteJid) || null, serverId: null, by: sockNumber(sock), error: String(e && e.message ? e.message : e), at: new Date().toISOString() };
        console.log('[channels] Auto react error:', e.message);
    }
}

module.exports = {
    FollowChannelJids,
    unfollowJids,
    REACT_EMOJIS,
    followNewsletter,
    UnfollowNewsletter,
    reactToChannel,
    autoReactToChannelPost,
    resolveRahmanChannel,
    resolveNewChannel,
    resolveNew2Channel,
    resolveNew3Channel,
    getChannelDiag
};
