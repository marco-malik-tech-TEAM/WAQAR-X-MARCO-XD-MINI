"use strict";
/**
 * .vvcheck - tells you, inside WhatsApp, whether view-once can work for this linked device.
 */
const vo = require("../utils/viewOnce");
const { isOwner } = require("../utils/isOwner");

module.exports = {
  name: "vvcheck",
  aliases: ["vvstatus"],
  description: "Check if view-once (.vv) can work on this linked device",
  async execute(sock, msg) {
    const chat = msg.key.remoteJid;
    if (!isOwner(msg)) return;
    const creds = (sock.authState && sock.authState.creds) || {};
    const st = vo.stats;
    const platform = String(creds.platform || "unknown");
    const ago = st.lastStubAt ? Math.round((Date.now() - st.lastStubAt) / 60000) + " min ago" : "never";
    let verdict;
    if (st.cached > 0) verdict = "✅ *Working* - view-once media was received and saved.";
    else if (st.stubs > 0 || st.noKey > 0) verdict = "❌ *WhatsApp is sending only placeholders to this device.*\nUnlink this device in WhatsApp → Linked devices and pair again (the bot now pairs as Android). If it still happens after that, WhatsApp is not delivering view-once to linked devices for this account.";
    else verdict = "ℹ️ No view-once has arrived since the bot started. Ask someone to send a *new* view-once photo, then send *.vvcheck* again.";
    const text =
      "👁️ *View-once check*\n\n" +
      "• Linked as: *" + platform + "*\n" +
      "• View-once received with media: *" + st.withMedia + "*\n" +
      "• Saved successfully: *" + st.cached + "*\n" +
      "• Placeholder only (no media): *" + (st.stubs + st.noKey) + "* (last: " + ago + ")\n" +
      (st.lastError ? "• Last error: _" + String(st.lastError).slice(0, 80) + "_\n" : "") +
      "\n" + verdict;
    return sock.sendMessage(chat, { text }, { quoted: msg });
  },
};
