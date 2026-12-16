// In-Browser 16:9 Widescreen & 9:16 Vertical Social Walkthrough Reel Recorder
// Composites live 3D WebGL frames with branded lower-third motion slates via Canvas MediaRecorder.

function drawCoverFrame(ctx, srcCanvas, outW, outH) {
  const sw = srcCanvas.width || outW;
  const sh = srcCanvas.height || outH;
  const srcRatio = sw / sh;
  const outRatio = outW / outH;
  let drawW = outW;
  let drawH = outH;
  let dx = 0;
  let dy = 0;
  if (srcRatio > outRatio) {
    drawH = outH;
    drawW = outH * srcRatio;
    dx = (outW - drawW) / 2;
  } else {
    drawW = outW;
    drawH = outW / srcRatio;
    dy = (outH - drawH) / 2;
  }
  ctx.fillStyle = "#081710";
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(srcCanvas, dx, dy, drawW, drawH);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawSlateOverlay(ctx, outW, outH, { isVertical, badgeText, projectTitle, caption, contactLine, themeColors, elapsedSec, totalSec }) {
  const c950 = themeColors?.primary950 || "#0d261b";
  const gold = themeColors?.accent400 || "#dec078";
  const pad = isVertical ? 34 : 38;

  // Top & bottom subtle gradient vignettes for legible typography
  const topGrad = ctx.createLinearGradient(0, 0, 0, isVertical ? 230 : 140);
  topGrad.addColorStop(0, "rgba(7, 18, 13, 0.86)");
  topGrad.addColorStop(1, "rgba(7, 18, 13, 0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, outW, isVertical ? 230 : 140);

  const botGrad = ctx.createLinearGradient(0, outH - (isVertical ? 290 : 180), 0, outH);
  botGrad.addColorStop(0, "rgba(7, 18, 13, 0)");
  botGrad.addColorStop(1, "rgba(7, 18, 13, 0.92)");
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, outH - (isVertical ? 290 : 180), outW, isVertical ? 290 : 180);

  // Top brand pill & project title
  ctx.font = `800 ${isVertical ? 18 : 16}px "Plus Jakarta Sans", sans-serif`;
  const badgeW = ctx.measureText(badgeText).width + 28;
  ctx.fillStyle = gold;
  drawRoundedRect(ctx, pad, pad, badgeW, isVertical ? 36 : 32, 8);
  ctx.fill();
  ctx.fillStyle = c950;
  ctx.fillText(badgeText, pad + 14, pad + (isVertical ? 24 : 21));

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${isVertical ? 30 : 24}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(projectTitle, pad, pad + (isVertical ? 76 : 62));

  // Bottom callout card + progress bar
  const cardH = isVertical ? 124 : 84;
  const cardY = outH - pad - cardH - 18;
  ctx.fillStyle = "rgba(13, 38, 27, 0.88)";
  drawRoundedRect(ctx, pad, cardY, outW - pad * 2, cardH, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(222, 192, 120, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = gold;
  ctx.font = `700 ${isVertical ? 16 : 13}px "JetBrains Mono", monospace`;
  ctx.fillText("LAWATAN INTERAKTIF 3D & 5D", pad + 18, cardY + (isVertical ? 32 : 24));

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${isVertical ? 24 : 20}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(caption, pad + 18, cardY + (isVertical ? 68 : 54));

  ctx.fillStyle = "rgba(243, 228, 188, 0.9)";
  ctx.font = `600 ${isVertical ? 18 : 14}px "JetBrains Mono", monospace`;
  ctx.fillText(contactLine, pad + 18, cardY + (isVertical ? 102 : 73));

  // Reel progress bar
  const pct = Math.min(1, Math.max(0, elapsedSec / totalSec));
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillRect(pad, outH - pad - 6, outW - pad * 2, 4);
  ctx.fillStyle = gold;
  ctx.fillRect(pad, outH - pad - 6, (outW - pad * 2) * pct, 4);
}

export async function recordWalkthroughReel({
  viewer,
  house,
  brandConfig,
  projectInfo,
  aspect = "16:9",
  onProgress,
  onRoofSync,
  onLightingSync
}) {
  if (!viewer?.renderer?.domElement || !house) {
    throw new Error("Viewer 3D belum bersedia untuk rakaman video.");
  }
  const isVertical = aspect === "9:16";
  const outW = isVertical ? 720 : 1280;
  const outH = isVertical ? 1280 : 720;

  const compCanvas = document.createElement("canvas");
  compCanvas.width = outW;
  compCanvas.height = outH;
  const ctx = compCanvas.getContext("2d");

  const prevLighting = viewer.currentLighting || "pagi";
  const prevRoofOpen = viewer.roofLiftTarget > 0;
  const prevAutoRotate = viewer.autoRotate;
  const prevWalk = viewer.walkMode;
  const prevAerial = viewer.aerialMode;

  viewer.setWalkMode(false);
  viewer.setAerialMode(false);
  viewer.setAutoRotate(true);

  const stops = [
    { caption: `${house.label} • Kediaman Setingkat Selesa & Jalan Komuniti 40'`, cam: house.cameras.hero, light: "pagi", roof: false, durMs: 2600 },
    { caption: `Ruang Tamu Hangat & Sejuk Alami • Siling Tinggi 3.0m`, cam: house.cameras.inside || house.cameras.front, light: "senja", roof: false, durMs: 2500 },
    { caption: `Laman Tepi Luas & 4 Bilik • 5 Minit ke Sekolah & Hospital`, cam: house.cameras.dollhouse || house.cameras.top, light: "pagi", roof: true, durMs: 2700 },
    { caption: `Pulang Ke Cahaya Hangat • Berpagar Penuh & Kalis Api BOMBA`, cam: house.cameras.front || house.cameras.hero, light: "malam", roof: false, durMs: 2700 }
  ];
  const totalMs = stops.reduce((s, x) => s + x.durMs, 0);

  const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const mimeType = mimeCandidates.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || "";
  if (typeof compCanvas.captureStream !== "function" || typeof window.MediaRecorder !== "function") {
    throw new Error("Pelayar ini tidak menyokong rakaman kanvas terus. Gunakan skrip FFmpeg/FilmCraft.");
  }

  const stream = compCanvas.captureStream(30);
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 }) : new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const contactText = `${projectInfo.contacts?.[0]?.phone || ""} • ${brandConfig.publicUrl.replace(/^https?:\/\//, "")}`;

  return new Promise((resolve) => {
    const startTime = performance.now();
    let activeIdx = -1;
    let rafId = 0;

    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      viewer.setLighting(prevLighting);
      onLightingSync?.(prevLighting);
      onRoofSync?.(prevRoofOpen);
      viewer.setAutoRotate(prevAutoRotate);
      if (prevAerial) viewer.setAerialMode(true);
      if (prevWalk) viewer.setWalkMode(true);

      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const tag = isVertical ? "9x16_Reels" : "16x9_Walkthrough";
      const slug = (brandConfig.siteSlug || "showroom").toUpperCase();
      const filename = `${slug}_${house.id}_${tag}.webm`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve({ filename, bytes: blob.size, aspect });
    };

    const tick = (now) => {
      const elapsed = now - startTime;
      if (elapsed >= totalMs) {
        onProgress?.(100);
        if (recorder.state === "recording") recorder.stop();
        return;
      }

      let acc = 0;
      let segIdx = 0;
      for (let i = 0; i < stops.length; i++) {
        if (elapsed < acc + stops[i].durMs) {
          segIdx = i;
          break;
        }
        acc += stops[i].durMs;
      }
      const seg = stops[segIdx];
      if (segIdx !== activeIdx) {
        activeIdx = segIdx;
        viewer.setLighting(seg.light);
        onLightingSync?.(seg.light);
        onRoofSync?.(!!seg.roof);
        if (seg.cam) viewer.flyTo(seg.cam.pos, seg.cam.target, true);
      }

      onProgress?.(Math.min(99, Math.round((elapsed / totalMs) * 100)));
      drawCoverFrame(ctx, viewer.renderer.domElement, outW, outH);
      drawSlateOverlay(ctx, outW, outH, {
        isVertical,
        badgeText: `${brandConfig.brandBadge} • ${house.label.toUpperCase()}`,
        projectTitle: projectInfo.title,
        caption: seg.caption,
        contactLine: contactText,
        themeColors: brandConfig.themeColors,
        elapsedSec: elapsed / 1000,
        totalSec: totalMs / 1000
      });
      rafId = requestAnimationFrame(tick);
    };

    recorder.start(250);
    rafId = requestAnimationFrame(tick);
  });
}
