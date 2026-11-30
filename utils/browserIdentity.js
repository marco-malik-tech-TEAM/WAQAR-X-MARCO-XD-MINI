"use strict";
/**
 * Which device WhatsApp thinks this bot is when it is linked.
 *
 * WhatsApp does NOT send the media of "view once" photos / videos / voice notes to linked devices that look
 * like WhatsApp Web / Desktop (this was the Ubuntu/Chrome identity) - the bot only receives an empty stub and
 * .vv can never open it. A linked device that identifies as an ANDROID companion does receive it.
 *
 * The identity is fixed when a number is PAIRED, so after this update the number has to be linked again once.
 *
 *   BOT_BROWSER=android              Android companion   -> view-once may work, but WhatsApp often refuses the pairing code ("Couldn't link device")
 *   BOT_BROWSER=ubuntu    (default)  Ubuntu / Chrome     -> pairing code links reliably
 *   BOT_BROWSER=macos                macOS / Chrome
 */
function pickBrowser(Browsers) {
  const mode = String(process.env.BOT_BROWSER || "ubuntu").trim().toLowerCase();
  const B = Browsers || {};
  const call = (fn, arg) => { try { const r = fn(arg); return Array.isArray(r) && r.length >= 2 ? r : null; } catch (_) { return null; } };

  if (mode === "ubuntu" || mode === "web") {
    return (typeof B.ubuntu === "function" && call(B.ubuntu, "Chrome")) || ["Ubuntu", "Chrome", "22.04.4"];
  }
  if (mode === "macos" || mode === "mac") {
    return (typeof B.macOS === "function" && call(B.macOS, "Chrome")) || ["Mac OS", "Chrome", "14.4.1"];
  }
  // android (default): use the library's own helper when it has one, else build the identity by hand
  for (const name of ["android", "androidPhone"]) {
    if (typeof B[name] === "function") {
      const r = call(B[name], "Chrome");
      if (r) return r;
    }
  }
  // second item is the WhatsApp platform type name (ANDROID_PHONE) - that is what marks the device as an Android phone
  return ["Android", "ANDROID_PHONE", "14"];
}

module.exports = { pickBrowser };
