"use strict";
/**
 * Send a message with a real one-tap "Copy" button (WhatsApp native-flow "cta_copy").
 *
 * WhatsApp only draws buttons on a message when the stanza carries the "biz / interactive / native_flow" nodes;
 * without them the message arrives as plain text and the button silently disappears. That is why the earlier
 * `interactiveButtons` attempt showed no button. Here the nodes are added explicitly through relayMessage.
 *
 * Order of attempts:  1) native-flow with biz nodes   2) library `interactiveButtons`   3) plain text (code in its own line)
 * @returns {Promise<"button"|"button-lib"|"text">}
 */
const baileys = require("@whiskeysockets/baileys");

async function sendCopyCode(sock, chat, { body, footer = "", code, quoted, copyLabel = "📋 Copy Code", extraButtons = [] }) {
  const cleanCode = String(code).replace(/[^A-Za-z0-9]/g, "");
  const buttons = [
    { name: "cta_copy", buttonParamsJson: JSON.stringify({ display_text: copyLabel, id: "copy_code", copy_code: cleanCode }) },
    ...extraButtons,
  ];

  // 1) explicit native-flow message + biz nodes
  try {
    const { generateWAMessageFromContent, proto } = baileys;
    const IM = proto.Message.InteractiveMessage;
    const content = {
      viewOnceMessage: {
        message: {
          messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
          interactiveMessage: IM.create({
            body: IM.Body.create({ text: body }),
            footer: IM.Footer.create({ text: footer }),
            header: IM.Header.create({ title: "", subtitle: "", hasMediaAttachment: false }),
            nativeFlowMessage: IM.NativeFlowMessage.create({ buttons, messageParamsJson: "" }),
          }),
        },
      },
    };
    const wa = generateWAMessageFromContent(chat, content, { userJid: sock.user && sock.user.id, quoted });
    const nodes = [
      { tag: "biz", attrs: {}, content: [{ tag: "interactive", attrs: { type: "native_flow", v: "1" }, content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }] }] },
    ];
    if (!String(chat).endsWith("@g.us")) nodes.push({ tag: "bot", attrs: { biz_bot: "1" } });
    await sock.relayMessage(chat, wa.message, { messageId: wa.key.id, additionalNodes: nodes });
    return "button";
  } catch (e) {
    console.error("[copyButton] native-flow failed:", e && e.message);
  }

  // 2) the library's own helper
  try {
    await sock.sendMessage(chat, { text: body, footer, interactiveButtons: buttons }, { quoted });
    return "button-lib";
  } catch (e) {
    console.error("[copyButton] interactiveButtons failed:", e && e.message);
  }

  // 3) plain text
  await sock.sendMessage(chat, { text: body }, { quoted });
  return "text";
}

module.exports = { sendCopyCode };
