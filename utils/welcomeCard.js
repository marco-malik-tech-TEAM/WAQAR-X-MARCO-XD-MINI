"use strict";
/**
 * WELCOME / GOODBYE card (gold VIP style):
 * bot name on top, crown, member's WhatsApp profile picture in a gold ring,
 * VIP badge, big title, member name, phone number, member number and group name.
 * Uses `sharp` (already a dependency). Returns a JPEG Buffer, or null on failure.
 */
const axios = require("axios");
const brand = require("./brand");

const esc = (s) => String(s == null ? "" : s).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + "…" : String(s));
const FONT = "DejaVu Sans, Arial, sans-serif";

async function fetchAvatar(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, "image");
    if (!url) return null;
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 });
    return Buffer.from(r.data);
  } catch (_) { return null; }
}

function defaultAvatarSvg(size) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <rect width="100%" height="100%" fill="#2a2118"/>
      <circle cx="${size / 2}" cy="${size * 0.38}" r="${size * 0.18}" fill="#e8c46a"/>
      <ellipse cx="${size / 2}" cy="${size * 0.82}" rx="${size * 0.32}" ry="${size * 0.26}" fill="#e8c46a"/>
    </svg>`);
}

/**
 * @param {object} o { sock, jid, number, name, groupName, memberCount, type: 'welcome'|'goodbye' }
 */
async function buildCard({ sock, jid, number, name, groupName, memberCount, type = "welcome" }) {
  try {
    const sharp = require("sharp");
    const W = 1000, H = 720, AV = 290, CX = 500, CY = 300;
    const isWelcome = type !== "goodbye";
    const gold1 = isWelcome ? "#fff1b8" : "#ffd7d0";
    const gold2 = isWelcome ? "#e8b923" : "#e0705f";
    const gold3 = isWelcome ? "#a06a0a" : "#8f2f22";
    const title = isWelcome ? "WELCOME" : "GOODBYE";
    const badge = isWelcome ? "VIP MEMBER" : "FAREWELL";
    const phone = number ? "+" + String(number).replace(/\D/g, "") : "";
    const shownName = clip((name && String(name).trim()) || phone || "Member", 24);
    const memberLine = isWelcome
      ? `${phone}${phone && memberCount ? "   •   " : ""}${memberCount ? "Member #" + memberCount : ""}`
      : `${phone}${phone && memberCount ? "   •   " : ""}${memberCount ? memberCount + " members left" : ""}`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f0b14"/><stop offset="0.6" stop-color="#1a1220"/><stop offset="1" stop-color="#2a1b0a"/></linearGradient>
        <radialGradient id="glow" cx="0.5" cy="0.42" r="0.5"><stop offset="0" stop-color="${gold2}" stop-opacity="0.28"/><stop offset="1" stop-color="${gold2}" stop-opacity="0"/></radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${gold1}"/><stop offset="0.5" stop-color="${gold2}"/><stop offset="1" stop-color="${gold3}"/></linearGradient>
      </defs>
      <rect width="${W}" height="${H}" rx="38" fill="url(#bg)"/>
      <rect width="${W}" height="${H}" rx="38" fill="url(#glow)"/>
      <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="30" fill="none" stroke="url(#gold)" stroke-width="5"/>
      <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="22" fill="none" stroke="${gold2}" stroke-opacity="0.35" stroke-width="2"/>
      <circle cx="110" cy="110" r="4" fill="${gold2}" fill-opacity="0.7"/><circle cx="880" cy="125" r="5" fill="${gold2}" fill-opacity="0.7"/>
      <circle cx="260" cy="190" r="3" fill="${gold2}" fill-opacity="0.5"/><circle cx="840" cy="470" r="5" fill="${gold2}" fill-opacity="0.6"/>
      <circle cx="170" cy="500" r="4" fill="${gold2}" fill-opacity="0.5"/>
      <text x="${CX}" y="62" text-anchor="middle" font-family="${FONT}" font-size="22" font-weight="700" fill="url(#gold)" letter-spacing="7">${esc(clip(brand.BOT_NAME, 30))}</text>
      <path d="M452 142 L440 92 L474 116 L500 80 L526 116 L560 92 L548 142 Z" fill="url(#gold)"/>
      <circle cx="440" cy="90" r="9" fill="url(#gold)"/><circle cx="500" cy="78" r="9" fill="url(#gold)"/><circle cx="560" cy="90" r="9" fill="url(#gold)"/>
      <circle cx="${CX}" cy="${CY}" r="${AV / 2 + 22}" fill="none" stroke="url(#gold)" stroke-width="14"/>
      <circle cx="${CX}" cy="${CY}" r="${AV / 2 + 8}" fill="#3a2d1f"/>
      <rect x="360" y="462" width="280" height="46" rx="23" fill="url(#gold)"/>
      <text x="${CX}" y="494" text-anchor="middle" font-family="${FONT}" font-size="26" font-weight="700" fill="#2a1a05" letter-spacing="4">★ ${badge} ★</text>
      <text x="${CX}" y="580" text-anchor="middle" font-family="${FONT}" font-size="86" font-weight="700" fill="url(#gold)" letter-spacing="10">${title}</text>
      <text x="${CX}" y="628" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="700" fill="#ffffff">${esc(shownName)}</text>
      <text x="${CX}" y="662" text-anchor="middle" font-family="${FONT}" font-size="22" fill="${gold1}">${esc(memberLine)}</text>
      <text x="${CX}" y="692" text-anchor="middle" font-family="${FONT}" font-size="20" fill="${gold2}">${esc(clip(groupName || "the group", 40))}</text>
    </svg>`;

    const avBuf = (await fetchAvatar(sock, jid)) || defaultAvatarSvg(AV);
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${AV}" height="${AV}"><circle cx="${AV / 2}" cy="${AV / 2}" r="${AV / 2}" fill="#fff"/></svg>`);
    const avatar = await sharp(avBuf).resize(AV, AV, { fit: "cover" })
      .composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();

    return await sharp(Buffer.from(svg))
      .composite([{ input: avatar, left: CX - AV / 2, top: CY - AV / 2 }])
      .jpeg({ quality: 92 }).toBuffer();
  } catch (e) {
    console.error("[welcomeCard] failed:", e.message);
    return null;
  }
}

module.exports = { buildCard };
