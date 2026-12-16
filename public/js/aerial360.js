import * as THREE from "three";

/**
 * Maps true compass bearing azimuthDeg (0=Utara, 90=Timur, 180=Selatan, -90=Barat)
 * to horizontal pixel coordinate on SphereGeometry (scaled -1,1,1) equirectangular texture.
 */
function azToX(azDeg, w) {
  const u = (((azDeg - 90) % 360) + 360) % 360 / 360;
  return u * w;
}

/**
 * Maps elevation angle pitchDeg (-90=nadir, 0=horizon, +90=zenith) to vertical pixel coordinate.
 */
function pitchToY(pitchDeg, h) {
  return h * (0.5 - pitchDeg / 180);
}

/**
 * Helper to draw an element wrapped cleanly across the horizontal 0/w texture seam.
 */
function drawWrapped(w, drawFn) {
  drawFn(0);
  drawFn(-w);
  drawFn(w);
}

/**
 * Generates an atmospheric 2:1 equirectangular Kuantan Site 360° panorama canvas
 * aligned with true compass bearings from Lot 1185 Kampung Padang Hills 3.
 */
export function buildProceduralAerialEquirectTexture() {
  const w = 4096;
  const h = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const horizonY = h * 0.5;

  // 1. Tropical Morning Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
  skyGrad.addColorStop(0.0, "#102d56");
  skyGrad.addColorStop(0.38, "#225a94");
  skyGrad.addColorStop(0.74, "#5da0cf");
  skyGrad.addColorStop(0.92, "#b8d9eb");
  skyGrad.addColorStop(1.0, "#f5e3c2");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY + 12);

  // Soft morning sun glow in the East-Northeast (~82 deg)
  const sunX = azToX(82, w);
  const sunY = pitchToY(14, h);
  drawWrapped(w, (ox) => {
    const sunGrad = ctx.createRadialGradient(sunX + ox, sunY, 18, sunX + ox, sunY, 440);
    sunGrad.addColorStop(0, "rgba(255, 250, 224, 0.96)");
    sunGrad.addColorStop(0.18, "rgba(255, 222, 145, 0.55)");
    sunGrad.addColorStop(0.55, "rgba(247, 198, 124, 0.16)");
    sunGrad.addColorStop(1, "rgba(247, 198, 124, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX + ox - 450, sunY - 450, 900, 900);
  });

  // Layered tropical clouds wrapped cleanly around the dome
  ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
  for (let i = 0; i < 42; i++) {
    const cx = ((i * 217) % w);
    const cy = h * 0.14 + Math.sin(i * 1.9) * (h * 0.14);
    const rx = 110 + (i % 5) * 44;
    const ry = 20 + (i % 4) * 11;
    drawWrapped(w, (ox) => {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 2. Ground Gradient (Horizon green to Lush Site Greens)
  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  groundGrad.addColorStop(0.0, "#7ea37a");
  groundGrad.addColorStop(0.09, "#5c8c53");
  groundGrad.addColorStop(0.28, "#3e743c");
  groundGrad.addColorStop(0.62, "#2f5f32");
  groundGrad.addColorStop(1.0, "#234a26");
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // 3. Regional Kuantan Relief & Distant Hills (higher Bukit Goh / Sg. Lembing hills in W/NW)
  ctx.fillStyle = "#4d7863";
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 8);
  for (let x = 0; x <= w; x += 16) {
    const u = x / w;
    const azDeg = (u * 360 + 90) % 360;
    const azRad = (azDeg * Math.PI) / 180;
    // Tallest hill silhouettes in W/NW (240..330 deg), gentler flat urban skyline in E/ESE (85..145 deg)
    const hillBias = Math.max(0.25, 0.55 - 0.35 * Math.cos(azRad + 0.9));
    const ridge =
      (16 + Math.sin(u * Math.PI * 10) * 12 + Math.cos(u * Math.PI * 24) * 7) * hillBias;
    ctx.lineTo(x, horizonY - ridge + 6);
  }
  ctx.lineTo(w, horizonY + 14);
  ctx.closePath();
  ctx.fill();

  // Foreground rolling treeline along horizon
  ctx.fillStyle = "#2d5939";
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 12);
  for (let x = 0; x <= w; x += 20) {
    const u = x / w;
    const ridge = 7 + Math.sin(u * Math.PI * 18) * 5 + Math.cos(u * Math.PI * 34) * 3;
    ctx.lineTo(x, horizonY + 6 - ridge * 0.65);
  }
  ctx.lineTo(w, horizonY + 18);
  ctx.closePath();
  ctx.fill();

  // 4. Subtle Skyline Silhouettes for Key Horizon Clusters
  // Indera Mahkota & Hospital/IIUM skyline (~102..126 deg)
  drawWrapped(w, (ox) => {
    const sxBase = azToX(114, w) + ox;
    ctx.fillStyle = "rgba(38, 62, 72, 0.62)";
    const blocks = [
      [-115, 18, 22], [-86, 26, 24], [-55, 19, 18], [-22, 31, 26],
      [10, 24, 22], [38, 29, 25], [70, 21, 20], [96, 17, 22]
    ];
    for (const [dx, bh, bw] of blocks) {
      ctx.fillRect(sxBase + dx, horizonY - bh + 5, bw, bh);
    }
    // Masjid Saidina Hamzah dome hint around ~156 deg
    const mx = azToX(156, w) + ox;
    ctx.fillStyle = "rgba(232, 224, 196, 0.85)";
    ctx.beginPath();
    ctx.arc(mx, pitchToY(-22, h) - 8, 13, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(mx - 15, pitchToY(-22, h) - 8, 30, 12);

    // ECRL KotaSAS viaduct line hint around ENE (~71 deg)
    const ex = azToX(71, w) + ox;
    ctx.fillStyle = "rgba(220, 232, 242, 0.72)";
    ctx.fillRect(ex - 95, horizonY - 12, 190, 5);
    for (let px = -80; px <= 80; px += 32) {
      ctx.fillRect(ex + px, horizonY - 7, 4, 11);
    }
  });

  // 5. Oil Palm / Tropical Foliage Grid + Surrounding Neighbourhood Roof Clusters
  // Green plantations in W/NW & SW; Taman Padang Maju (N), Kg. Padang (E), IM (ESE/SE)
  for (let i = 0; i < 420; i++) {
    const gx = (i * 193) % w;
    const gy = pitchToY(-26, h) + ((i * 71) % Math.max(120, h * 0.25));
    const r = 7 + (i % 5) * 4;
    ctx.fillStyle = i % 3 === 0 ? "rgba(31, 74, 34, 0.55)" : "rgba(62, 115, 55, 0.48)";
    drawWrapped(w, (ox) => {
      ctx.beginPath();
      ctx.arc(gx + ox, gy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tamanZones = [
    { az: 4, span: 18, pitchMin: -18, pitchMax: -10, count: 28, roofs: ["#945842", "#697178"] },    // Padang Maju (N)
    { az: 60, span: 24, pitchMin: -28, pitchMax: -13, count: 32, roofs: ["#9f6048", "#747b82"] },   // Kg. Padang Permai (ENE)
    { az: 100, span: 36, pitchMin: -28, pitchMax: -10, count: 50, roofs: ["#8f5846", "#5f6870"] },  // Kg. Padang -> IM (E/ESE)
    { az: 144, span: 28, pitchMin: -24, pitchMax: -11, count: 30, roofs: ["#965d48", "#656d74"] },  // SMK IM2 / KPM (SE)
    { az: -65, span: 24, pitchMin: -26, pitchMax: -15, count: 16, roofs: ["#9d694b", "#b28e54"] }   // Kampung west edge
  ];
  for (const z of tamanZones) {
    for (let i = 0; i < z.count; i++) {
      const daz = ((i * 37) % (z.span * 2)) - z.span;
      const p = z.pitchMin + (((i * 29) % 100) / 100) * (z.pitchMax - z.pitchMin);
      const rx = azToX(z.az + daz, w);
      const ry = pitchToY(p, h);
      const bw = 12 + (i % 4) * 5;
      const bh = 7 + (i % 3) * 3;
      ctx.fillStyle = z.roofs[i % z.roofs.length];
      drawWrapped(w, (ox) => {
        ctx.fillRect(rx + ox - bw / 2, ry - bh / 2, bw, bh);
      });
    }
  }

  // 6. Regional Arterial Highway & Main Road Ribbons Mapped to True Bearings
  const drawCorridor = (azBottom, azHorizon, widthBottom, widthTop, stroke, centerline = null) => {
    const x1 = azToX(azBottom, w);
    const y1 = pitchToY(-44, h);
    const x2 = azToX(azHorizon, w);
    const y2 = pitchToY(-2, h);
    drawWrapped(w, (ox) => {
      // Shift target across seam smoothly using shortest angular delta
      let dx = x2 - x1;
      if (dx > w / 2) dx -= w;
      if (dx < -w / 2) dx += w;
      const mx = x1 + ox + dx * 0.45;
      const my = (y1 + y2) * 0.55;

      const grad = ctx.createLinearGradient(0, y1, 0, y2);
      grad.addColorStop(0, stroke);
      grad.addColorStop(1, "rgba(180, 192, 204, 0.28)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = widthBottom;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1 + ox, y1);
      ctx.quadraticCurveTo(mx, my, x1 + ox + dx, y2);
      ctx.stroke();

      if (centerline) {
        ctx.strokeStyle = centerline;
        ctx.lineWidth = Math.max(2, widthTop * 0.25);
        ctx.setLineDash([14, 14]);
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1);
        ctx.quadraticCurveTo(mx, my, x1 + ox + dx, y2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  };

  // Lorong Kg. Padang Permai -> Jalan Kuantan–Sungai Lembing (NE -> E/ESE & W)
  drawCorridor(24, 96, 18, 6, "#3a4249", "rgba(255,214,110,0.65)");
  drawCorridor(10, -82, 16, 5, "#3a4249", "rgba(255,255,255,0.45)");
  // Lebuhraya Pantai Timur LPT1 & Plaza Tol Kuantan (NNW -30 deg)
  drawCorridor(-22, -30, 24, 8, "#2d3748", "rgba(250, 204, 21, 0.72)");
  // Laluan Bandar Indera Mahkota (SE/ESE +118 deg)
  drawCorridor(110, 119, 18, 6, "#374151", "rgba(255,255,255,0.4)");
  // Koridor Pintasan Kuantan arah Lapangan Terbang LTSAS (SSW -153 deg)
  drawCorridor(-156, -153, 16, 5, "#374151", "rgba(147, 197, 253, 0.55)");

  // Subtle concentric distance arcs (1 km & 5 km visual cues on ground)
  for (const [pitchRing, label] of [[-21, "Zon ~1 km"], [-9, "Radius ~5 km"]]) {
    const ry = pitchToY(pitchRing, h);
    ctx.strokeStyle = "rgba(222, 192, 120, 0.2)";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "bold 20px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = "rgba(255, 244, 214, 0.58)";
    for (const azMark of [0, 90, 180, -90]) {
      drawWrapped(w, (ox) => {
        ctx.fillText(label, azToX(azMark, w) + ox + 16, ry - 8);
      });
    }
  }

  // 7. Tapak Projek KPH3 Lot 1185 (PT 156924–156951) directly beneath nadir (-34..-88 deg)
  const siteTopY = pitchToY(-36, h);
  ctx.fillStyle = "rgba(33, 66, 46, 0.9)";
  ctx.fillRect(0, siteTopY, w, h - siteTopY);

  // Gold perimeter highlight & Internal Jalan Premix 40' loop
  ctx.strokeStyle = "#dec078";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, pitchToY(-40, h));
  ctx.lineTo(w, pitchToY(-40, h));
  ctx.stroke();

  // Internal 40' asphalt estate road
  ctx.fillStyle = "#2d353c";
  ctx.fillRect(0, pitchToY(-62, h), w, 120);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 3;
  ctx.setLineDash([28, 22]);
  ctx.beginPath();
  ctx.moveTo(0, pitchToY(-65, h));
  ctx.lineTo(w, pitchToY(-65, h));
  ctx.stroke();
  ctx.setLineDash([]);

  // 28 Semi-D House Units around the site nadir band (-42 to -58 and -68 to -82)
  for (let i = 0; i < 14; i++) {
    const ux = ((i + 0.5) / 14) * w;
    // Upper row (Type A x11, Type B x3 towards NE)
    const isTypeBUpper = i >= 1 && i <= 3;
    ctx.fillStyle = isTypeBUpper ? "#7c3c31" : "#6b382e";
    ctx.fillRect(ux - 54, pitchToY(-52, h), isTypeBUpper ? 126 : 108, 72);
    ctx.fillStyle = isTypeBUpper ? "#facc15" : "rgba(255, 255, 255, 0.65)";
    ctx.font = "bold 20px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(isTypeBUpper ? "JENIS B" : "JENIS A", ux - 36, pitchToY(-52, h) + 42);

    // Lower row
    const isTypeBLower = i >= 10 && i <= 12;
    ctx.fillStyle = isTypeBLower ? "#7c3c31" : "#6b382e";
    ctx.fillRect(ux - 54, pitchToY(-76, h), isTypeBLower ? 126 : 108, 72);
    ctx.fillStyle = isTypeBLower ? "#facc15" : "rgba(255, 255, 255, 0.65)";
    ctx.fillText(isTypeBLower ? "JENIS B" : "JENIS A", ux - 36, pitchToY(-76, h) + 42);
  }

  // Site badge repeated cleanly around nadir ring
  ctx.font = "bold 26px 'Plus Jakarta Sans', sans-serif";
  ctx.fillStyle = "rgba(255, 240, 198, 0.9)";
  for (const azSite of [-90, 0, 90, 180]) {
    drawWrapped(w, (ox) => {
      ctx.fillText("LOT 1185 • KPH3 (28 BERKEMBAR HAKMILIK KEKAL)", azToX(azSite, w) + ox - 290, pitchToY(-44, h));
    });
  }

  // 8. True-Bearing 8-Point Compass Strip & Degree Ticks Along Horizon
  const tickY = horizonY - 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 2;
  for (let deg = 0; deg < 360; deg += 15) {
    const tx = azToX(deg, w);
    const isMajor = deg % 45 === 0;
    drawWrapped(w, (ox) => {
      ctx.beginPath();
      ctx.moveTo(tx + ox, tickY - (isMajor ? 22 : 10));
      ctx.lineTo(tx + ox, tickY + 4);
      ctx.stroke();
    });
  }

  const compassDirs = [
    [0, "UTARA (N) • LPT1 / Padang Maju"],
    [45, "TIMUR LAUT (NE) • ECRL KotaSAS"],
    [90, "TIMUR (E) • Kg. Padang"],
    [135, "TENGGARA (SE) • Indera Mahkota"],
    [180, "SELATAN (S) • Pintasan Kuantan"],
    [-135, "BARAT DAYA (SW) • Arah LTSAS"],
    [-90, "BARAT (W) • Sg. Lembing"],
    [-45, "BARAT LAUT (NW) • Tol LPT1"]
  ];
  ctx.font = "bold 24px 'Plus Jakarta Sans', sans-serif";
  for (const [deg, txt] of compassDirs) {
    const cx = azToX(deg, w);
    const tw = ctx.measureText(txt).width;
    drawWrapped(w, (ox) => {
      ctx.fillStyle = "rgba(13, 38, 27, 0.72)";
      ctx.fillRect(cx + ox - tw / 2 - 14, horizonY + 12, tw + 28, 34);
      ctx.strokeStyle = "rgba(222, 192, 120, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx + ox - tw / 2 - 14, horizonY + 12, tw + 28, 34);
      ctx.fillStyle = "#fff5d6";
      ctx.fillText(txt, cx + ox - tw / 2, horizonY + 37);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export class Aerial360Stage {
  constructor(hotspots = []) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, 16 / 9, 0.1, 400);
    this.camera.position.set(0, 0, 0);

    // Default orientation: facing NE (~45 deg) showing both Tapak KPH3 & East/Indera Mahkota/ECRL landmarks
    this.yaw = THREE.MathUtils.degToRad(45);
    this.pitch = THREE.MathUtils.degToRad(-22);
    this.fov = 76;
    this.hotspots = hotspots;
    this.customTextureLoaded = false;

    const geo = new THREE.SphereGeometry(200, 72, 48);
    geo.scale(-1, 1, 1);

    this.proceduralTex = buildProceduralAerialEquirectTexture();
    this.mat = new THREE.MeshBasicMaterial({ map: this.proceduralTex });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.scene.add(this.mesh);

    this._syncCamera();
  }

  async loadEquirectUrl(url) {
    const loader = new THREE.TextureLoader();
    const tex = await loader.loadAsync(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.customTex && this.customTex !== this.proceduralTex) {
      this.customTex.dispose();
    }
    this.customTex = tex;
    this.mat.map = tex;
    this.mat.needsUpdate = true;
    this.customTextureLoaded = true;
  }

  loadCustomFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const tex = new THREE.Texture(img);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          if (this.customTex && this.customTex !== this.proceduralTex) {
            this.customTex.dispose();
          }
          this.customTex = tex;
          this.mat.map = tex;
          this.mat.needsUpdate = true;
          this.customTextureLoaded = true;
          resolve(true);
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  resetProcedural() {
    this.mat.map = this.proceduralTex;
    this.mat.needsUpdate = true;
    this.customTextureLoaded = false;
  }

  lookByDelta(dx, dy) {
    this.yaw -= dx * 0.0042;
    this.pitch = Math.max(-1.25, Math.min(1.05, this.pitch + dy * 0.0042));
    this._syncCamera();
  }

  lookAtSpot(azimuthDeg, pitchDeg) {
    this.yaw = THREE.MathUtils.degToRad(azimuthDeg);
    this.pitch = THREE.MathUtils.degToRad(pitchDeg);
    this._syncCamera();
  }

  zoomDelta(deltaY) {
    this.fov = Math.max(40, Math.min(98, this.fov + deltaY * 0.04));
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  stepAutoPan(speed = 0.0022) {
    this.yaw += speed;
    this._syncCamera();
  }

  getYawDeg() {
    const deg = THREE.MathUtils.radToDeg(this.yaw);
    return ((Math.round(deg) % 360) + 360) % 360;
  }

  resetView() {
    this.fov = 76;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.lookAtSpot(45, -22);
  }

  _syncCamera() {
    const target = new THREE.Vector3(
      Math.cos(this.pitch) * Math.sin(this.yaw),
      Math.sin(this.pitch),
      -Math.cos(this.pitch) * Math.cos(this.yaw)
    );
    this.camera.lookAt(target);
  }

  projectHotspots(width, height) {
    return this.hotspots.map((spot) => {
      const az = THREE.MathUtils.degToRad(spot.azimuthDeg);
      const el = THREE.MathUtils.degToRad(spot.pitchDeg);
      const dir = new THREE.Vector3(
        Math.cos(el) * Math.sin(az) * 100,
        Math.sin(el) * 100,
        -Math.cos(el) * Math.cos(az) * 100
      );
      const v = dir.clone().project(this.camera);
      const visible =
        v.z >= -1 &&
        v.z <= 1 &&
        Math.abs(v.x) <= 1.04 &&
        Math.abs(v.y) <= 1.04;
      return {
        id: spot.id,
        cat: spot.cat || "tapak",
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        visible
      };
    });
  }

  dispose() {
    this.proceduralTex?.dispose();
    if (this.customTex) this.customTex.dispose();
    this.mat.dispose();
    this.mesh.geometry.dispose();
  }
}
