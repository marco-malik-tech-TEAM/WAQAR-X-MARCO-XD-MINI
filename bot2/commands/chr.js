// .chr — react to a message with an emoji.
// The Java WhatsappReactionRequest the user pasted (official WhatsApp
// Business API), done the Baileys way: one sendMessage with a react.
// Owner + the bot's own numbers only: the owner, any number the bot
// runs on (this server's live sessions, or the socket's own number),
// and nobody else — outsiders messaging the bot (menu/ping checkers)
// are refused.
//   Reply to any message + .chr <emoji>  → bot reacts to that message (default ❤️)
//   .chr <channel post link> [emoji]     → API-first, up to 4 emojis: White3DL
//       (White3DL Core API, Railway — queue-accept, reaction lands ~1-2 min
//       later, live-proven 2026-11-29 on post 110) FIRST, then Rin
//       (apiii-xrina.my.id, RIN_API_KEY), then Asitha (V2 .rch chain),
//       then Baileys (.reactpost path) as fallback — the reply says
//       honestly which path delivered the reaction. White3DL takes
//       all emojis as ONE "emojis" string (portal docs, 2026-11-29);
//       its success:true is a queue-accept, never a
//       confirmed delivery, so the reply says "request sent, 1-2 min
//       mein lagegi" — never "lag gaya".
//   Reply + .chr off                     → remove the bot's reaction from that message
// The react key is rebuilt from the reply context (stanzaId + participant),
// exactly how Baileys addresses a quoted message; fromMe is set only when
// the quoted message is the bot's own (participant == this socket's JID).
// Link mode needs WHITE3DL_API_KEY (White3DL Core, public default key
// 'redx' is used when the var is unset), RIN_API_KEY (apiii-xrina.my.id,
// free on registration) and/or ASITHA_JWT (asitha.top, static key) in
// Config Vars; without any of them, link mode still works via the
// Baileys fallback.
'use strict';
const { toFont7 } = require('../lib/fonts');
const { isOwner } = require('../utils/isOwner');
const { doReact } = require('../lib/adminActions');
const { reactViaAsitha, MAX_EMOJIS } = require('../lib/asithaReact');
const { reactViaRin } = require('../lib/rinReact');
const { reactViaWhite3dl } = require('../lib/white3dlReact');

const DEFAULT_EMOJI = '❤️';
const REMOVE_WORDS = new Set(['off', 'remove', 'none', 'hatado', 'hatao']);

// Find the reply context (quoted message + stanzaId + participant) no matter
// which message type carries it — same scan as commands/viewonce.js.
function findQuotedContext(message) {
    const content = (message && message.message) || {};
    for (const key of Object.keys(content)) {
        const ctx = content[key] && content[key].contextInfo;
        if (ctx && ctx.quotedMessage) {
            return { stanzaId: ctx.stanzaId || null, participant: ctx.participant || null };
        }
    }
    return null;
}

function isChannelPostLink(text) {
    return /whatsapp\.com\/channel\//i.test(text || '');
}

function bareNumber(jid) {
    return String(jid || '').split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
}

function usageText() {
    return '❌ ' + toFont7('Usage:') + ' ' + toFont7('reply to a message and send') + ' .chr <emoji>\n'
        + toFont7('Example:') + ' .chr ❤️\n'
        + toFont7('Channel post:') + ' .chr <post link> [emoji]\n'
        + toFont7('Remove reaction:') + ' .chr off';
}

async function chrCommand(sock, chatId, message, argsText) {
    try {
        if (!isOwner(message)) {
            await sock.sendMessage(chatId, {
                text: '❌ ' + toFont7('Only the owner and the bot\'s own numbers can use this command.'),
                contextInfo: { forwardingScore: 1, isForwarded: true },
            }, { quoted: message });
            return;
        }
        const parts = (argsText || '').trim().split(/\s+/).filter(Boolean);
        const first = parts[0] || '';

        // ---- Mode 2: channel post link — API-first, as .chr ----
        // White3DL (queue-accept, reaction lands ~1-2 min later) FIRST,
        // then Rin (free key), then Asitha (same chain as V2 .rch):
        // up to 4 emojis, comma- or space-separated. White3DL takes
        // all of them as one "emojis" string (portal docs, 2026-11-29).
        // If all APIs fail (no key, backend block, daily
        // quota spent), fall back to the Baileys react (.reactpost path)
        // so .chr never gets worse — the reply says honestly which path
        // won, and for White3DL it says "request sent" (queued), never
        // a confirmed delivery.
        if (first && isChannelPostLink(first)) {
            const emojiArg = parts.slice(1).join(' ');
            const emojis = emojiArg
                ? emojiArg.split(/[,\s]+/).filter(Boolean)
                : [DEFAULT_EMOJI];
            if (emojis.length > MAX_EMOJIS) {
                await sock.sendMessage(chatId, {
                    text: '❌ ' + toFont7('Max 4 emojis allowed.'),
                    contextInfo: { forwardingScore: 1, isForwarded: true },
                }, { quoted: message });
                return;
            }
            const w3Res = await reactViaWhite3dl(first, emojis);
            if (w3Res.ok) {
                await sock.sendMessage(chatId, {
                    text: '✅ ' + toFont7('Request sent') + ' ' + emojis.join('') + ' ' + toFont7('on') + ' ' + first + ' (White3DL — ' + toFont7('reaction 1-2 min mein lagegi, post par check kar lo') + ')',
                    contextInfo: { forwardingScore: 1, isForwarded: true },
                }, { quoted: message });
                return;
            }
            const rinRes = await reactViaRin(first, emojis);
            if (rinRes.ok) {
                await sock.sendMessage(chatId, {
                    text: '✅ ' + toFont7('Reacted') + ' ' + emojis.join(', ') + ' ' + toFont7('on') + ' ' + first + ' (Rin API)',
                    contextInfo: { forwardingScore: 1, isForwarded: true },
                }, { quoted: message });
                return;
            }
            const apiRes = await reactViaAsitha(first, emojis);
            if (apiRes.ok) {
                await sock.sendMessage(chatId, {
                    text: '✅ ' + toFont7('Reacted') + ' ' + emojis.join(', ') + ' ' + toFont7('on') + ' ' + first + ' (Asitha API)',
                    contextInfo: { forwardingScore: 1, isForwarded: true },
                }, { quoted: message });
                return;
            }
            const note = (r, name) => r.code === 'no-key'
                ? name + ' key not set'
                : name + ': ' + (r.detail || r.code);
            const apiNote = note(w3Res, 'White3DL') + '; ' + note(rinRes, 'Rin') + '; ' + note(apiRes, 'Asitha');
            const res = await doReact(sock, first, emojis[0]);
            if (!res.ok) {
                let text;
                if (res.kind === 'invalid') {
                    text = '❌ ' + toFont7('Invalid post link.') + '\n' + toFont7('Paste a POST link, not just a channel link:') + ' https://whatsapp.com/channel/0029VbE1PSOGzzKS8DCvLM32/123\n' + toFont7('Copy it from the post itself (Copy Link on the post).');
                } else if (res.kind === 'not-found') {
                    text = '❌ ' + toFont7('Channel not found.') + ' ' + toFont7('The link may be wrong or the channel may be gone.') + (res.detail ? ' (' + res.detail + ')' : '');
                } else {
                    text = '❌ ' + toFont7('Could not react to that post.') + '\n' + toFont7('Check the post link, and follow the channel first with:') + ' .followchannel ' + first.split('/').slice(0, 5).join('/');
                }
                await sock.sendMessage(chatId, {
                    text,
                    contextInfo: { forwardingScore: 1, isForwarded: true },
                }, { quoted: message });
                return;
            }
            await sock.sendMessage(chatId, {
                text: '✅ ' + toFont7('Reacted') + ' ' + emojis[0] + ' ' + toFont7('on') + ' ' + (res.name || res.id) + ' — ' + toFont7('post') + ' ' + res.postId + ' (Baileys — ' + apiNote + ')',
                contextInfo: { forwardingScore: 1, isForwarded: true },
            }, { quoted: message });
            return;
        }

        // ---- Mode 1: reply to a message ----
        const quoted = findQuotedContext(message);
        if (!quoted || !quoted.stanzaId) {
            await sock.sendMessage(chatId, {
                text: usageText(),
                contextInfo: { forwardingScore: 1, isForwarded: true },
            }, { quoted: message });
            return;
        }
        const word = (first || '').toLowerCase();
        if (first && /^[a-zA-Z]+$/.test(first) && !REMOVE_WORDS.has(word)) {
            await sock.sendMessage(chatId, {
                text: '❌ ' + toFont7('Send an emoji, not a word.') + '\n' + toFont7('Example:') + ' .chr ❤️',
                contextInfo: { forwardingScore: 1, isForwarded: true },
            }, { quoted: message });
            return;
        }
        const emoji = REMOVE_WORDS.has(word) ? '' : (first || DEFAULT_EMOJI);
        const myJid = sock && sock.user ? sock.user.id : '';
        const key = { remoteJid: chatId, id: quoted.stanzaId };
        if (quoted.participant) {
            key.participant = quoted.participant;
            key.fromMe = bareNumber(quoted.participant) === bareNumber(myJid);
        }
        await sock.sendMessage(chatId, { react: { text: emoji, key } });
        await sock.sendMessage(chatId, {
            text: emoji
                ? '✅ ' + toFont7('Reacted') + ' ' + emoji
                : '✅ ' + toFont7('Reaction removed'),
            contextInfo: { forwardingScore: 1, isForwarded: true },
        }, { quoted: message });
    } catch (error) {
        console.error('[chr]', error && error.message ? error.message : error);
        await sock.sendMessage(chatId, {
            text: '❌ ' + toFont7('Failed to react.'),
            contextInfo: { forwardingScore: 1, isForwarded: true },
        }, { quoted: message }).catch(() => {});
    }
}

module.exports = {
    name: 'chr',
    aliases: ['channelreact', 'creact'],
    category: 'owner',
    description: 'Owner only. Reply to a message + .chr <emoji> to react, or .chr <channel post link> [emojis] to react on a channel post. .chr off removes the reaction.',
    async execute(sock, msg, args = []) {
        return chrCommand(sock, msg.key.remoteJid, msg, (args || []).join(' '));
    },
};
