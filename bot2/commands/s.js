"use strict";
/**
 * .s / .sticker
 *  - reply to a photo      -> normal sticker
 *  - reply to a video/GIF  -> SOUND sticker (animated sticker + the video's own audio, first 10 seconds).
 *      Real sound stickers need a Baileys build that has sock.sendSoundSticker (the ITACHI-BAILEYS fork).
 *      On normal Baileys the bot still sends the animated sticker AND the sound as a voice note right after it.
 */
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const { Sticker, StickerTypes } = require("wa-sticker-formatter");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const sharp = require("sharp");
const brand = require("../utils/brand");

const ffmpegPath = process.env.FFMPEG_PATH || require("ffmpeg-static") || "ffmpeg";
const ffprobePath = process.env.FFPROBE_PATH || "ffprobe";
const MAX_SECONDS = 10;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_STICKER_BYTES = 900 * 1024;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const c = spawn(cmd, args);
    let out = "", err = "";
    c.stdout.on("data", (d) => (out += d));
    c.stderr.on("data", (d) => (err += d));
    c.on("error", reject);
    c.on("close", (code) => (code === 0 ? resolve({ out, err }) : reject(new Error(cmd + " exited " + code + ": " + err.slice(0, 300)))));
  });
}

async function probe(file) {
  try {
    const { out } = await run(ffprobePath, ["-v", "error", "-show_entries", "stream=codec_type", "-show_entries", "format=duration", "-of", "json", file]);
    const j = JSON.parse(out);
    const d = parseFloat(j && j.format && j.format.duration);
    return { duration: Number.isFinite(d) ? d : undefined, hasAudio: (j.streams || []).some((s) => s.codec_type === "audio"), ok: true };
  } catch (_) { return { duration: undefined, hasAudio: false, ok: false }; }
}

async function toWebp(input, quality, size) {
  const out = path.join(os.tmpdir(), "marco-s-" + crypto.randomBytes(6).toString("hex") + ".webp");
  await run(ffmpegPath, ["-y", "-i", input, "-t", String(MAX_SECONDS), "-vf",
    `scale=${size}:${size}:force_original_aspect_ratio=decrease,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p,fps=15`,
    "-c:v", "libwebp", "-loop", "0", "-quality", String(quality), "-an", out]);
  const buf = fs.readFileSync(out);
  try { fs.unlinkSync(out); } catch (_) {}
  return buf;
}

async function toOgg(input) {
  const out = path.join(os.tmpdir(), "marco-s-" + crypto.randomBytes(6).toString("hex") + ".ogg");
  try {
    await run(ffmpegPath, ["-y", "-i", input, "-map", "0:a:0", "-t", String(MAX_SECONDS), "-c:a", "libopus", "-ac", "1", "-ar", "48000", "-b:a", "64k", "-vn", out]);
    const buf = fs.readFileSync(out);
    return buf.length > 100 && buf.slice(0, 4).toString("ascii") === "OggS" ? buf : null;
  } catch (_) { return null; }
  finally { try { fs.unlinkSync(out); } catch (_) {} }
}

async function download(media, type) {
  const stream = await downloadContentFromMessage(media, type);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

module.exports = {
  name: "s",
  aliases: ["sticker"],
  description: "Reply to a photo = sticker. Reply to a video = sound sticker (animated sticker with its audio, max 10 sec).",
  category: "media",
  async execute(sock, msg) {
    const jid = msg.key.remoteJid;
    const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });
    try {
      const ctx = msg.message && msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo;
      const q = ctx && ctx.quotedMessage;
      const direct = msg.message && (msg.message.imageMessage || msg.message.videoMessage);
      const src = q || (direct ? msg.message : null);
      if (!src) return reply("❌ Reply to a photo or video with .s");

      const imageMsg = src.imageMessage;
      const videoMsg = src.videoMessage;
      if (!imageMsg && !videoMsg) return reply("❌ Reply to a photo or video with .s");
      const pack = msg.pushName || "No Name";

      // ---------- photo: normal sticker ----------
      if (imageMsg) {
        const buf = await download(imageMsg, "image");
        const png = await sharp(buf).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
        const st = new Sticker(png, { pack, author: brand.BOT_NAME, type: StickerTypes.DEFAULT, quality: 100, background: "transparent" });
        return sock.sendMessage(jid, { sticker: await st.toBuffer() }, { quoted: msg });
      }

      // ---------- video: sound sticker ----------
      const buf = await download(videoMsg, "video");
      if (buf.length > MAX_VIDEO_BYTES) return reply("❌ Video is too big (over 50 MB). Try a shorter one.");
      const input = path.join(os.tmpdir(), "marco-s-" + crypto.randomBytes(6).toString("hex") + ".mp4");
      fs.writeFileSync(input, buf);
      try {
        try { await sock.sendMessage(jid, { react: { text: "🎧", key: msg.key } }); } catch (_) {}
        const info = await probe(input);
        const seconds = typeof info.duration === "number" ? Math.min(info.duration, MAX_SECONDS) : (typeof videoMsg.seconds === "number" ? Math.min(videoMsg.seconds, MAX_SECONDS) : undefined);
        const trimmed = typeof info.duration === "number" && info.duration > MAX_SECONDS;

        let webp = await toWebp(input, 80, 512);
        if (webp.length > MAX_STICKER_BYTES) webp = await toWebp(input, 55, 512);
        if (webp.length > MAX_STICKER_BYTES) webp = await toWebp(input, 50, 384);

        // if ffprobe is missing we still try to pull the audio: toOgg returns null when there is none
        const ogg = (info.hasAudio || !info.ok) ? await toOgg(input) : null;
        if (trimmed) await reply("ℹ️ The video is longer than 10 seconds - only the first 10 seconds were used.");

        if (ogg && typeof sock.sendSoundSticker === "function") {
          await sock.sendSoundSticker(jid, { sticker: webp, audio: ogg, ...(typeof seconds === "number" ? { seconds } : {}) }, { quoted: msg });
        } else {
          const st = new Sticker(webp, { pack, author: brand.BOT_NAME, type: StickerTypes.DEFAULT, quality: 60 });
          let out;
          try { out = await st.toBuffer(); } catch (_) { out = webp; }
          await sock.sendMessage(jid, { sticker: out, isAnimated: true }, { quoted: msg });
          if (ogg) {
            await sock.sendMessage(jid, { audio: ogg, mimetype: "audio/ogg; codecs=opus", ptt: true }, { quoted: msg });
          } else {
            await reply("ℹ️ This video has no sound, so a plain animated sticker was made.");
          }
        }
        try { await sock.sendMessage(jid, { react: { text: "✅", key: msg.key } }); } catch (_) {}
      } finally {
        try { fs.unlinkSync(input); } catch (_) {}
      }
    } catch (e) {
      console.error("[s]", e && e.message);
      try { await reply("❌ Failed to create sticker."); } catch (_) {}
    }
  },
};
