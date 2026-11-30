"use strict";
/**
 * .muth — مزاحیہ پرینک (اردو). Tags only the person who runs the command.
 */
async function muthCmd(sock, chatId, msg) {
  const sender = msg.key.participant || (msg.key.fromMe ? sock.user.id.split(":")[0] + "@s.whatsapp.net" : msg.key.remoteJid);
  const tag = "@" + sender.split("@")[0].split(":")[0];
  const mentions = [sender];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const steps = [
    `🎯 ٹارگٹ لاک ہو گیا: ${tag}`,
    `🔥 ${tag} کے لیے ماحول گرم ہو رہا ہے... 🔥`,
    `🖐️ ہاتھ تیار ہے... ✅`,
    `🧴 تیل لگا کر تیاری ہو رہی ہے... 😏`,
    `🚀 چلو شروع کرتے ہیں...`,
    ...[1, 2, 3, 4, 5].map((n) => `${n} ${"✊".repeat(n)}`),
    ...[1, 2, 3, 4, 5].map((n) => `${n} ${Array.from({ length: n }, (_, i) => (i % 2 ? "💦" : "💧")).join("")}`),
    `😫 اُف!! 🙌🙌🙌`,
    `😮‍💨 مشن مکمل ہو گیا... 🤤`,
    `😂🤣😂🤣😂🤣😂🤣`,
    `🏁 ${tag}، مشن کامیاب! 😂`,
    `🚿 اب فوراً جا کر نہا لو! 🛁🤣`,
  ];
  try {
    try { await sock.sendPresenceUpdate("composing", chatId); } catch (_) {}
    for (let i = 0; i < steps.length; i++) {
      try { await sock.sendMessage(chatId, { text: steps[i], mentions }, i === 0 ? { quoted: msg } : undefined); } catch (_) {}
      if (i < steps.length - 1) await sleep(900);
    }
    try { await sock.sendPresenceUpdate("paused", chatId); } catch (_) {}
  } catch (_) {}
}

module.exports = {
  name: "muth",
  aliases: [],
  description: "مزاحیہ پرینک۔ استعمال: .muth",
  async execute(sock, msg) {
    return muthCmd(sock, msg.key.remoteJid, msg);
  },
};
