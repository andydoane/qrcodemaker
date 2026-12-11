"use strict";

const input = document.getElementById("url");
const form = document.getElementById("qr-form");
const make = document.getElementById("make");
const result = document.getElementById("result");
const canvas = document.getElementById("preview");
const download = document.getElementById("download");
const SIZE = 1000;
let png = "";
let filename = "";

// Only accept web links. A bare domain is treated as an HTTPS link.
function parseLink(raw) {
  let value = raw.trim();
  if (!value || /[\\\s]/.test(value)) return null;
  if (!/^https?:\/\//i.test(value)) {
    if (value.includes("://") || !/^[^/?#]+\.[^/?#]+(?:[/?#]|$)/.test(value)) return null;
    value = "https://" + value;
  }
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && url.hostname
      ? url : null;
  } catch {
    return null;
  }
}

// Keep every module an exact integer number of pixels. Reserve at least
// 100px of white padding per side AND at least four full QR modules.
function drawCode(code) {
  const count = code.getModuleCount();
  const scale = Math.floor(Math.min((SIZE - 200) / count, SIZE / (count + 8)));
  const offset = Math.floor((SIZE - count * scale) / 2);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "#000000";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) {
        ctx.fillRect(offset + col * scale, offset + row * scale, scale, scale);
      }
    }
  }
}

function reset() {
  make.disabled = !parseLink(input.value);
  result.hidden = true;
  png = "";
  filename = "";
}

input.addEventListener("input", reset);
window.addEventListener("pageshow", reset);
reset();

form.addEventListener("submit", event => {
  event.preventDefault();
  const url = parseLink(input.value);
  if (!url) return;
  result.hidden = true;
  png = "";
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
    const code = qrcode(0, "M");
    code.addData(url.href, "Byte");
    code.make();
    drawCode(code);
    png = canvas.toDataURL("image/png");
    if (!png.startsWith("data:image/png;")) throw new Error("PNG export failed");
    filename = "qrcode-" + url.hostname.replace(/[^a-z0-9.-]/gi, "-") + ".png";
    result.hidden = false;
  } catch {
    alert("Could not make a QR code for this link. Try a shorter URL.");
  }
});

download.addEventListener("click", () => {
  if (!png || result.hidden) return;
  const link = document.createElement("a");
  link.href = png;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
});
