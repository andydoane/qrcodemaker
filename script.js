"use strict";

const input = document.getElementById("url");
const form = document.getElementById("qr-form");
const make = document.getElementById("make");
const result = document.getElementById("result");
const preview = document.getElementById("preview");
const download = document.getElementById("download");
const SIZE = 1000;
const PADDING = 25;
let pngFile = null;
let previewUrl = "";
let generation = 0;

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

// Reserve exactly 25 pixels on each side. Round each module boundary
// independently so the 950px grid has no gaps, overlaps, or antialiasing,
// even when its width is not divisible by the number of modules.
// This fixed border may be narrower than the recommended four-module quiet zone.
function drawCode(code) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const count = code.getModuleCount();
  const gridSize = SIZE - 2 * PADDING;
  const edges = Array.from({ length: count + 1 }, (_, i) =>
    PADDING + Math.round(i * gridSize / count)
  );
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "#000000";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) {
        ctx.fillRect(
          edges[col], edges[row],
          edges[col + 1] - edges[col], edges[row + 1] - edges[row]
        );
      }
    }
  }
  return canvas;
}

function clearResult() {
  generation++;
  result.hidden = true;
  pngFile = null;
  preview.removeAttribute("src");
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = "";
}

function reset() {
  make.disabled = !parseLink(input.value);
  clearResult();
}

input.addEventListener("input", reset);
window.addEventListener("pageshow", reset);
reset();

form.addEventListener("submit", async event => {
  event.preventDefault();
  const url = parseLink(input.value);
  if (!url) return;
  clearResult();
  const current = generation;
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
    const code = qrcode(0, "M");
    code.addData(url.href, "Byte");
    code.make();
    const canvas = drawCode(code);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(value => {
        if (value) resolve(value);
        else reject(new Error("PNG export failed"));
      }, "image/png");
    });
    // Discard a late export if the user edited the link or generated again.
    if (current !== generation) return;
    const filename = "qrcode-" + url.hostname.replace(/[^a-z0-9.-]/gi, "-") + ".png";
    pngFile = new File([blob], filename, { type: "image/png" });
    previewUrl = URL.createObjectURL(pngFile);
    preview.src = previewUrl;
    result.hidden = false;
  } catch {
    if (current === generation) {
      clearResult();
      alert("Could not make a QR code for this link. Try a shorter URL.");
    }
  }
});

function isAppleMobile() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function canShareFile(file) {
  try {
    return typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function saveFile(file) {
  // A separate object URL lets an in-progress download survive a new preview.
  const objectUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = file.name;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Revoking immediately can interrupt a download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  }
}

download.addEventListener("click", async () => {
  const file = pngFile;
  if (!file || result.hidden) return;
  // iOS/iPadOS: share a real PNG file during the original button gesture.
  // Android and desktop: keep the familiar direct download; use sharing if
  // the browser does not support the download attribute but can share files.
  const supportsDownload = "download" in document.createElement("a");
  if ((isAppleMobile() || !supportsDownload) && canShareFile(file)) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // Closing the share sheet should never trigger an unwanted download.
      if (error.name === "AbortError" || file !== pngFile) return;
    }
  }
  saveFile(file);
});
