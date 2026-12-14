import * as THREE from "three";

/**
 * Generates a 2:1 Equirectangular (4096x2048) Aerial CGI + Site Plot Panorama
 * centered over Lot 1185 (Taman Kampung Padang Hills 3) in Kuantan, Pahang.
 * Any user-supplied 2:1 drone equirectangular photo (/assets/aerial-360.jpg) can replace this texture.
 */
function buildProceduralAerialEquirectTexture() {
  const w = 4096;
  const h = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // 1. Sky Hemisphere (top half y = 0..1024)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  skyGrad.addColorStop(0.0, "#143b63");
  skyGrad.addColorStop(0.48, "#3e7fae");
  skyGrad.addColorStop(0.84, "#9bd0eb");
  skyGrad.addColorStop(1.0, "#f5e3be");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.52);

  // Soft warm morning sun near Sungai Lembing east-northeast horizon
  const sunX = w * 0.28;
  const sunY = h * 0.42;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 320);
  sunGlow.addColorStop(0, "rgba(255, 248, 224, 0.98)");
  sunGlow.addColorStop(0.18, "rgba(255, 222, 150, 0.65)");
  sunGlow.addColorStop(1, "rgba(255, 210, 140, 0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h * 0.55);

  // Wispy tropical clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
  for (let i = 0; i < 42; i++) {
    const cx = ((i * 217) % w);
    const cy = 220 + ((i * 89) % 520);
    const rx = 140 + ((i * 37) % 180);
    const ry = 22 + ((i * 19) % 28);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling Kuantan / Bukit Goh / Sungai Lembing horizon mountain ridge
  ctx.fillStyle = "#486b5c";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.50);
  for (let x = 0; x <= w; x += 32) {
    const a = (x / w) * Math.PI * 2;
    const ridge =
      Math.sin(a * 3) * 32 +
      Math.sin(a * 7 + 1.2) * 18 +
      Math.cos(a * 13) * 9;
    ctx.lineTo(x, h * 0.49 - Math.max(0, 28 + ridge));
  }
  ctx.lineTo(w, h * 0.53);
  ctx.lineTo(0, h * 0.53);
  ctx.closePath();
  ctx.fill();

  // 2. Ground Hemisphere (bottom half y = 1024..2048)
  const groundGrad = ctx.createLinearGradient(0, h * 0.49, 0, h);
  groundGrad.addColorStop(0.0, "#758f6c");
  groundGrad.addColorStop(0.22, "#4e6d4a");
  groundGrad.addColorStop(0.58, "#395738");
  groundGrad.addColorStop(1.0, "#2f472e");
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, h * 0.495, w, h * 0.505);

  // Surrounding oil-palm / green corridor texture patches
  for (let i = 0; i < 650; i++) {
    const gx = (i * 499) % w;
    const gy = h * 0.53 + ((i * 313) % (h * 0.44));
    const r = 10 + (i % 16);
    ctx.fillStyle = i % 3 === 0 ? "rgba(62, 98, 56, 0.42)" : "rgba(33, 62, 34, 0.36)";
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizon Jalan Kuantan – Sungai Lembing arterial road band
  ctx.fillStyle = "#3c4146";
  ctx.fillRect(0, h * 0.545, w, 26);
  ctx.strokeStyle = "#f2d16b";
  ctx.setLineDash([28, 22]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.558);
  ctx.lineTo(w, h * 0.558);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. Detailed Nadir Site Plot Zone (bottom area around y = 1480..1920 -> directly below drone!)
  const siteY = h * 0.72;
  const siteW = w * 0.78;
  const siteX = (w - siteW) * 0.5;
  const siteH = 380;

  // Cleared engineered site platform (PL 14.0m–16.0m) + 40' Premix internal spine
  ctx.fillStyle = "rgba(218, 212, 198, 0.90)";
  ctx.fillRect(siteX, siteY, siteW, siteH);

  // Premix 40' Road + Kerb
  ctx.fillStyle = "#383e45";
  ctx.fillRect(siteX + 40, siteY + 150, siteW - 80, 68);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.setLineDash([24, 18]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(siteX + 60, siteY + 184);
  ctx.lineTo(siteX + siteW - 60, siteY + 184);
  ctx.stroke();
  ctx.setLineDash([]);

  // Plot blocks: 14 Semi-D pairs (28 units: 22 Type A in warm cream/emerald + 6 Type B in gold highlight)
  const plotCols = 7;
  const colSpan = (siteW - 160) / plotCols;
  for (let row = 0; row < 2; row++) {
    const py = row === 0 ? siteY + 28 : siteY + 236;
    for (let c = 0; c < plotCols; c++) {
      const px = siteX + 80 + c * colSpan;
      const isTypeB = c >= 5 && row === 1;
      // Lot turf border
      ctx.fillStyle = isTypeB ? "#cfe4d2" : "#dde7d9";
      ctx.fillRect(px, py, colSpan - 18, 108);
      ctx.strokeStyle = "#163c2b";
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, colSpan - 18, 108);
      // Twin Semi-D Roofs
      ctx.fillStyle = isTypeB ? "#b98e38" : "#6c4839";
      ctx.fillRect(px + 18, py + 18, colSpan - 54, 72);
      ctx.fillStyle = isTypeB ? "#f3e4bc" : "#eef2ee";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(isTypeB ? `TYPE B (2U)` : `TYPE A (2U)`, px + 26, py + 60);
    }
  }

  // Compass strip along horizon
  ctx.font = "bold 26px sans-serif";
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  const dirs = [
    [0.0, "UTARA (N)"],
    [0.25, "TIMUR (E) • Kuantan"],
    [0.5, "SELATAN (S)"],
    [0.75, "BARAT (W) • Sg. Lembing"]
  ];
  for (const [f, txt] of dirs) {
    ctx.fillText(txt, w * f + 24, h * 0.515);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export class Aerial360Stage {
  constructor(hotspots = []) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 400);
    this.camera.position.set(0, 0, 0);

    this.yaw = 0.25;
    this.pitch = -0.38;
    this.fov = 76;
    this.hotspots = hotspots;
    this.customTextureLoaded = false;

    const geo = new THREE.SphereGeometry(120, 64, 48);
    geo.scale(-1, 1, 1);

    this.defaultTexture = buildProceduralAerialEquirectTexture();
    this.sphereMat = new THREE.MeshBasicMaterial({ map: this.defaultTexture });
    this.dome = new THREE.Mesh(geo, this.sphereMat);
    this.scene.add(this.dome);

    this._syncCamera();
  }

  loadEquirectUrl(url) {
    return new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.sphereMat.map = tex;
          this.sphereMat.needsUpdate = true;
          this.customTextureLoaded = true;
          resolve(true);
        },
        undefined,
        reject
      );
    });
  }

  loadCustomFile(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const loader = new THREE.TextureLoader();
      loader.load(
        objectUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.sphereMat.map = tex;
          this.sphereMat.needsUpdate = true;
          this.customTextureLoaded = true;
          URL.revokeObjectURL(objectUrl);
          resolve(true);
        },
        undefined,
        (err) => {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      );
    });
  }

  resetProcedural() {
    this.sphereMat.map = this.defaultTexture;
    this.sphereMat.needsUpdate = true;
    this.customTextureLoaded = false;
  }

  lookByDelta(dx, dy) {
    this.yaw -= dx * 0.0042;
    this.pitch = Math.max(-1.42, Math.min(0.65, this.pitch - dy * 0.0042));
    this._syncCamera();
  }

  lookAtSpot(azimuthDeg, pitchDeg) {
    this.yaw = THREE.MathUtils.degToRad(azimuthDeg);
    this.pitch = THREE.MathUtils.degToRad(pitchDeg);
    this._syncCamera();
  }

  zoomDelta(deltaY) {
    this.fov = Math.max(36, Math.min(95, this.fov + deltaY * 0.035));
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  stepAutoPan() {
    this.yaw += 0.0014;
    this._syncCamera();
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
      const visible = v.z >= -1 && v.z <= 1;
      return {
        ...spot,
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        visible
      };
    });
  }

  dispose() {
    this.defaultTexture?.dispose();
    this.sphereMat?.dispose();
  }
}
