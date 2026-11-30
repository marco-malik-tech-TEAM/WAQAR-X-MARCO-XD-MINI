// Shared follow / react / join / block / report core for BOT 2.
//
// Used by TWO front-ends, so the Baileys logic lives here once:
//   - the WhatsApp commands (.followchannel / .reactpost / .joingroup /
//     .report), which keep their owner check and their styled reply
//     text, and
//   - the hub admin panel's POST /admin/action and POST /admin/report
//     endpoints (lib/server.js), which need the same actions without
//     any WhatsApp reply.
// Block has NO WhatsApp command — it is panel-only.
//
// Every function returns a plain result — never sends a message:
//   { ok, kind, message, name?, id?, postId?, emoji?, detail? }
//   kind: 'ok' | 'invalid' | 'not-found' | 'follow-failed'
//         | 'react-failed' | 'join-failed' | 'already-member'
//         | 'block-failed' | 'already-blocked' | 'report-failed'
// message is plain English (the panel shows it as-is); detail is the
// raw Baileys error, included only to explain a failure.
'use strict';
const { reactToChannel } = require('./channels');

const DEFAULT_EMOJI = '❤️';

function parseChannelCode(arg) {
    if (!arg) return null;
    const m = String(arg).match(/whatsapp\.com\/channel\/([\w-]+)/);
    if (m) return m[1];
    // Bare invite code (e.g. 0029VbE1PSOGzzKS8DCvLM32).
    // Real channel invite codes always start with 0029.
    if (/^0029[\w-]{10,}$/.test(arg)) return arg;
    return null;
}

function parsePostLink(arg) {
    if (!arg) return null;
    const m = String(arg).match(/whatsapp\.com\/channel\/([\w-]+)\/([^\s\/?#]+)/);
    if (m) return { code: m[1], postId: m[2] };
    return null;
}

function parseInviteCode(arg) {
    if (!arg) return null;
    const m = String(arg).match(/chat\.whatsapp\.com\/([\w-]+)/);
    if (m) return m[1];
    // Bare invite code (e.g. LHTIYxmyZ3mDXC5X0aFjSZ — 22 chars).
    if (/^[\w-]{20,24}$/.test(arg)) return arg;
    return null;
}

function errDetail(e) {
    return e && e.message ? String(e.message) : 'failed';
}

async function resolveChannel(sock, code) {
    // Returns { meta } or { error, detail } — never throws for a bad channel.
    try {
        const meta = await sock.newsletterMetadata('invite', code);
        if (!meta || !meta.id) return { error: 'Channel not found. The link may be wrong or the channel may be gone.', detail: null };
        return { meta };
    } catch (e) {
        return { error: 'Channel not found. The link may be wrong or the channel may be gone. (' + errDetail(e) + ')', detail: errDetail(e) };
    }
}

async function doFollow(sock, link) {
    const code = parseChannelCode((link || '').trim());
    if (!code) {
        return { ok: false, kind: 'invalid', message: 'Invalid channel link. Paste a link like: https://whatsapp.com/channel/0029VbE1PSOGzzKS8DCvLM32' };
    }
    const resolved = await resolveChannel(sock, code);
    if (resolved.error) return { ok: false, kind: 'not-found', message: resolved.error, detail: resolved.detail || null };
    const meta = resolved.meta;
    try {
        await sock.newsletterFollow(meta.id);
    } catch (e) {
        return { ok: false, kind: 'follow-failed', message: 'Could not follow the channel. (' + errDetail(e) + ')', detail: errDetail(e) };
    }
    return { ok: true, kind: 'ok', message: 'Followed channel: ' + (meta.name || meta.id), name: meta.name || null, id: meta.id };
}

async function doReact(sock, link, emoji) {
    const parsed = parsePostLink((link || '').trim());
    if (!parsed) {
        return { ok: false, kind: 'invalid', message: 'Invalid post link. Paste a POST link, not just a channel link: https://whatsapp.com/channel/0029VbE1PSOGzzKS8DCvLM32/123 — copy it from the post itself.' };
    }
    const em = emoji || DEFAULT_EMOJI;
    const resolved = await resolveChannel(sock, parsed.code);
    if (resolved.error) return { ok: false, kind: 'not-found', message: resolved.error, detail: resolved.detail || null };
    const meta = resolved.meta;
    let ok = false;
    try {
        ok = await reactToChannel(sock, meta.id, parsed.postId, em);
    } catch (e) {
        console.error('[adminActions] react error:', errDetail(e));
        ok = false;
    }
    if (!ok) {
        return { ok: false, kind: 'react-failed', message: 'Could not react to that post. Check the post link, and follow the channel first.' };
    }
    return { ok: true, kind: 'ok', message: 'Reacted ' + em + ' on ' + (meta.name || meta.id) + ' — post ' + parsed.postId, name: meta.name || null, id: meta.id, postId: parsed.postId, emoji: em };
}

async function doJoin(sock, link) {
    const code = parseInviteCode((link || '').trim());
    if (!code) {
        return { ok: false, kind: 'invalid', message: 'Invalid group invite link. Paste a link like: https://chat.whatsapp.com/LHTIYxmyZ3mDXC5X0aFjSZ' };
    }
    // 1) Read the invite: group name + id. A failure here does NOT
    // stop the join — the join is tried anyway.
    let info = null;
    try {
        info = await sock.groupGetInviteInfo(code);
    } catch (_) { info = null; }
    const groupName = (info && (info.subject || info.name)) || null;
    const groupId = (info && info.id) || null;
    // 2) Already a member? Then there is nothing to join.
    if (groupId && typeof sock.groupFetchAllParticipating === 'function') {
        try {
            const groups = await sock.groupFetchAllParticipating();
            if (groups && groups[groupId]) {
                return { ok: true, kind: 'already-member', message: 'Already a member of: ' + (groupName || groupId), name: groupName, id: groupId };
            }
        } catch (_) { /* check failed — join is tried anyway */ }
    }
    // 3) Join.
    let gid = null;
    try {
        gid = await sock.groupAcceptInvite(code);
    } catch (e) {
        return { ok: false, kind: 'join-failed', message: 'Could not join the group. The invite may be expired, revoked, or the group may be full. (' + errDetail(e) + ')', detail: errDetail(e) };
    }
    const joinedId = gid || groupId || '';
    return { ok: true, kind: 'ok', message: 'Joined group: ' + (groupName || joinedId || 'OK'), name: groupName, id: joinedId };
}

function parsePhoneNumber(arg) {
    if (!arg) return null;
    const digits = String(arg).replace(/[^0-9]/g, '');
    // WhatsApp numbers are E.164: 7-15 digits, country code first.
    if (!/^[0-9]{7,15}$/.test(digits)) return null;
    return digits;
}

async function doBlock(sock, number) {
    const digits = parsePhoneNumber((number || '').trim());
    if (!digits) {
        return { ok: false, kind: 'invalid', message: 'Invalid number. Paste a phone number like: 923001234567 (digits only, country code first).' };
    }
    // Never block the session's own number.
    let own = null;
    try {
        const id = sock.user && sock.user.id;
        if (id) own = String(id).split(':')[0].replace(/[^0-9]/g, '');
    } catch (_) { own = null; }
    if (own && own === digits) {
        return { ok: false, kind: 'invalid', message: 'That is this bot number itself — it cannot block itself.' };
    }
    const jid = digits + '@s.whatsapp.net';
    // Already blocked? Then there is nothing to do.
    if (typeof sock.fetchBlocklist === 'function') {
        try {
            const list = await sock.fetchBlocklist();
            if (Array.isArray(list) && list.some((j) => String(j).split('@')[0].replace(/[^0-9]/g, '') === digits)) {
                return { ok: true, kind: 'already-blocked', message: 'Already blocked: ' + digits };
            }
        } catch (_) { /* check failed — block is tried anyway */ }
    }
    if (typeof sock.updateBlockStatus !== 'function') {
        return { ok: false, kind: 'block-failed', message: 'This bot cannot block numbers (block is not available on this session).' };
    }
    try {
        await sock.updateBlockStatus(jid, 'block');
    } catch (e) {
        return { ok: false, kind: 'block-failed', message: 'Could not block ' + digits + '. (' + errDetail(e) + ')', detail: errDetail(e) };
    }
    return { ok: true, kind: 'ok', message: 'Blocked ' + digits };
}

async function doReport(sock, number) {
    const digits = parsePhoneNumber((number || '').trim());
    if (!digits) {
        return { ok: false, kind: 'invalid', message: 'Invalid number. Paste a phone number like: 923001234567 (digits only, country code first).' };
    }
    // Never report the session's own number.
    let own = null;
    try {
        const id = sock.user && sock.user.id;
        if (id) own = String(id).split(':')[0].replace(/[^0-9]/g, '');
    } catch (_) { own = null; }
    if (own && own === digits) {
        return { ok: false, kind: 'invalid', message: 'That is this bot number itself — it cannot report itself.' };
    }
    // The fork's reportSpam (ITACHI-BAILEYS). On old code the method does
    // not exist — say so honestly instead of faking a report.
    if (typeof sock.reportSpam !== 'function') {
        return { ok: false, kind: 'report-failed', message: 'This bot does not have the report update yet — press Deploy Branch on the bot servers, then try again.' };
    }
    const jid = digits + '@s.whatsapp.net';
    try {
        await sock.reportSpam(jid);
    } catch (e) {
        return { ok: false, kind: 'report-failed', message: 'Could not report ' + digits + '. (' + errDetail(e) + ')', detail: errDetail(e) };
    }
    return { ok: true, kind: 'ok', message: 'Reported ' + digits + ' as spam' };
}

module.exports = {
    DEFAULT_EMOJI,
    parseChannelCode,
    parsePostLink,
    parseInviteCode,
    parsePhoneNumber,
    doFollow,
    doReact,
    doJoin,
    doBlock,
    doReport,
};
