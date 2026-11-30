const brand = require("../utils/brand");
const sm = require("../utils/sessionManager");
const { sendCopyCode } = require("../utils/copyButton");
const lastUse = new Map();

module.exports = {
  name: "pair2",
  aliases: ["rent2"],
  description: "Pair a WhatsApp number to Bot 2 (unlimited, anyone can use). Usage: .pair2 <number>",
  async execute(sock, msg, args) {
    const chat = msg.key.remoteJid;
    const sender = msg.key.participant || chat;
    const number = (args.join(" ").match(/\d+/g) || []).join("");
    if (!number || number.length < 8 || number.length > 15)
      return sock.sendMessage(chat, { text: "🔗 *Pair your WhatsApp with Bot 2*\n\nSend your number with country code (no +):\n*.pair2 923001234567*" }, { quoted: msg });

    const now = Date.now();
    if (now - (lastUse.get(sender) || 0) < 20000)
      return sock.sendMessage(chat, { text: "⏳ Please wait a few seconds before the next request." }, { quoted: msg });
    lastUse.set(sender, now);

    // hide the number: delete the user's ".pair <number>" message right away (works for the bot's own
    // messages, and in groups where the bot is admin; silently ignored otherwise)
    const deleteCmd = async () => { try { await sock.sendMessage(chat, { delete: msg.key }); } catch (_) {} };
    await deleteCmd();
    const wait = await sock.sendMessage(chat, { text: "⏳ Generating your pairing code, please wait..." });
    try {
      const code = await sm.requestPairing(2, number, "wa:" + sender);
      const body =
          `🔑 *Pairing code (Bot 2):*\n\n\`${code}\`\n\n` +
          `📋 Long-press the single 8-character line above to copy only the code.\n\n` +
          `1️⃣ Open WhatsApp\n2️⃣ Settings → Linked Devices → Link a Device\n` +
          `3️⃣ Tap *Link with phone number instead*\n4️⃣ Enter this code\n\n` +
          `⚠️ Enter it *immediately* — it expires in about 60 seconds.\n` +
          `After linking, send *.menu* in any chat to use your bot.\n\n_${brand.FOOTER}_`; 

      // Real "Copy Code" button (one tap copies only the 8 characters). Falls back to plain text if WhatsApp refuses buttons.
      const how = await sendCopyCode(sock, chat, {
        body, footer: brand.FOOTER, code, quoted: msg,
        extraButtons: [{ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: "🔗 Open WhatsApp", url: "https://wa.me/", merchant_url: "https://wa.me/" }) }],
      });
      try { await sock.sendMessage(chat, { delete: wait.key }); } catch (_) {}
      if (how === "text") {
        // no button possible: send the bare code once more so it can be long-pressed and copied on its own
        try { await sock.sendMessage(chat, { text: String(code).replace(/[^A-Za-z0-9]/g, "") }); } catch (_) {}
      }
    } catch (e) {
      console.error("[pair2]", e.message);
      await sock.sendMessage(chat, { text: "⚠️ " + e.message, edit: wait.key });
    }
  },
};
