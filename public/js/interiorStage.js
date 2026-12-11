import * as THREE from "three";

const texCache = {};
function loadRepeatTexture(loader, url, repX = 1, repY = 1, srgb = true) {
  const key = `${url}_${repX}_${repY}`;
  if (texCache[key]) return texCache[key];
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  texCache[key] = tex;
  return tex;
}

export function createAnimatedTvTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 72;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let tick = 0;
  const update = () => {
    tick += 0.04;
    const grd = ctx.createLinearGradient(0, 0, 128, 72);
    const h1 = (Math.sin(tick * 0.7) * 20 + 200) | 0;
    const h2 = (Math.cos(tick * 0.5) * 25 + 32) | 0;
    grd.addColorStop(0, `hsl(${h1}, 65%, 32%)`);
    grd.addColorStop(0.55, `hsl(${(h1 + 35) % 360}, 60%, 42%)`);
    grd.addColorStop(1, `hsl(${h2}, 70%, 28%)`);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 128, 72);

    // Subtle cinema silhouette hills & drifting warm sun orb
    ctx.fillStyle = "rgba(255, 224, 150, 0.85)";
    ctx.beginPath();
    ctx.arc(64 + Math.sin(tick) * 18, 28 + Math.cos(tick * 0.8) * 5, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(18, 34, 28, 0.72)";
    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.lineTo(0, 48);
    ctx.quadraticCurveTo(38, 36, 74, 52);
    ctx.quadraticCurveTo(104, 42, 128, 50);
    ctx.lineTo(128, 72);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(10, 60, 108, 3);
    ctx.fillStyle = "#f0c869";
    ctx.fillRect(10, 60, ((tick * 12) % 108), 3);
    texture.needsUpdate = true;
  };
  update();
  return { texture, update };
}

function createMaterials(tvTexture) {
  const loader = new THREE.TextureLoader();

  const oakMap = loadRepeatTexture(loader, "/assets/textures/oak_color.jpg", 3, 3, true);
  const oakNorm = loadRepeatTexture(loader, "/assets/textures/oak_normal.jpg", 3, 3, false);
  const marbleMap = loadRepeatTexture(loader, "/assets/textures/marble_color.jpg", 2, 2, true);
  const linenMap = loadRepeatTexture(loader, "/assets/textures/linen_color.jpg", 3, 3, true);
  const woolMap = loadRepeatTexture(loader, "/assets/textures/wool_color.jpg", 2, 2, true);
  const tileMap = loadRepeatTexture(loader, "/assets/textures/tile_color.jpg", 4, 4, true);

  return {
    oakFloor: new THREE.MeshStandardMaterial({ map: oakMap, normalMap: oakNorm, roughness: 0.45, metalness: 0.02, color: 0xe6cbb0 }),
    oakWood: new THREE.MeshStandardMaterial({ map: oakMap, roughness: 0.5, metalness: 0.04, color: 0xc29368 }),
    darkWalnut: new THREE.MeshStandardMaterial({ map: oakMap, roughness: 0.45, metalness: 0.05, color: 0x4f3828 }),
    marbleFloor: new THREE.MeshStandardMaterial({ map: marbleMap, roughness: 0.22, metalness: 0.04, color: 0xfbfaf7 }),
    tileKitchen: new THREE.MeshStandardMaterial({ map: tileMap, roughness: 0.35, metalness: 0.03, color: 0xe9e6df }),
    rugMaterial: new THREE.MeshStandardMaterial({ map: woolMap, roughness: 0.92, color: 0xcfd6cf }),
    rugGold: new THREE.MeshStandardMaterial({ map: woolMap, roughness: 0.92, color: 0xdcccb0 }),
    sofaLinen: new THREE.MeshStandardMaterial({ map: linenMap, roughness: 0.85, color: 0xd8d3c8 }),
    cushionEmerald: new THREE.MeshStandardMaterial({ map: linenMap, roughness: 0.8, color: 0x24563f }),
    cushionGold: new THREE.MeshStandardMaterial({ map: linenMap, roughness: 0.8, color: 0xc89f4e }),
    curtainSheer: new THREE.MeshStandardMaterial({ map: linenMap, color: 0xf7f5ef, roughness: 0.9, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    curtainDrape: new THREE.MeshStandardMaterial({ map: linenMap, color: 0x8f8574, roughness: 0.88 }),
    mattressWhite: new THREE.MeshStandardMaterial({ map: linenMap, roughness: 0.85, color: 0xf5f4f0 }),
    bedThrow: new THREE.MeshStandardMaterial({ map: linenMap, roughness: 0.82, color: 0x2b5d44 }),
    metalBlack: new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.35, metalness: 0.75 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.2, metalness: 0.88 }),
    goldFrame: new THREE.MeshStandardMaterial({ color: 0xcfa957, roughness: 0.32, metalness: 0.7 }),
    lampShade: new THREE.MeshStandardMaterial({ color: 0xfff0d4, emissive: 0xffb85c, emissiveIntensity: 0.65, roughness: 0.6 }),
    tvScreen: new THREE.MeshStandardMaterial({ map: tvTexture, emissiveMap: tvTexture, emissive: 0xffffff, emissiveIntensity: 1.05, roughness: 0.15 }),
    paintCanvasA: new THREE.MeshStandardMaterial({ color: 0xd7bfa0, roughness: 0.7 }),
    paintCanvasB: new THREE.MeshStandardMaterial({ color: 0x35644e, roughness: 0.7 }),
    foliageGreen: new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.82 }),
    potTerracotta: new THREE.MeshStandardMaterial({ color: 0xc5b8a5, roughness: 0.78 }),
    ceramicCup: new THREE.MeshStandardMaterial({ color: 0xf9fafb, roughness: 0.2 }),
    humanSkin: new THREE.MeshStandardMaterial({ color: 0xd9a786, roughness: 0.72 }),
    humanShirtA: new THREE.MeshStandardMaterial({ color: 0x2c4e6b, roughness: 0.82 }),
    humanShirtB: new THREE.MeshStandardMaterial({ color: 0xc26e5a, roughness: 0.82 }),
    humanShirtC: new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.82 }),
    humanPants: new THREE.MeshStandardMaterial({ color: 0x2f353d, roughness: 0.86 }),
    humanHair: new THREE.MeshStandardMaterial({ color: 0x1e1d20, roughness: 0.8 }),
    carPaintWhite: new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.18, metalness: 0.35 }),
    carPaintGrey: new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.22, metalness: 0.55 }),
    carGlass: new THREE.MeshStandardMaterial({ color: 0x1e2932, roughness: 0.08, metalness: 0.45 }),
    carWheel: new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.85 })
  };
}

function addBox(parent, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildCurtainSet(parent, axis, x, z, width, mats, yBottom = 0.22, yTop = 2.74) {
  const h = yTop - yBottom;
  const midY = (yTop + yBottom) / 2;
  const g = new THREE.Group();
  const rodW = width + 0.36;

  // Rod
  const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, rodW, 10);
  const rod = new THREE.Mesh(rodGeo, mats.metalBlack);
  rod.position.set(x, yTop + 0.03, z);
  rod.rotation.z = Math.PI / 2;
  if (axis === "Z") rod.rotation.y = Math.PI / 2;
  g.add(rod);

  // Translucent sheer behind drapes
  const sheerW = width * 0.92;
  if (axis === "X") {
    addBox(g, sheerW, h - 0.04, 0.015, x, midY, z, mats.curtainSheer).castShadow = false;
  } else {
    addBox(g, 0.015, h - 0.04, sheerW, x, midY, z, mats.curtainSheer).castShadow = false;
  }

  // Left & Right pleated drape panels
  const panelW = Math.max(0.26, width * 0.19);
  for (const s of [-1, 1]) {
    const offset = s * (width * 0.5 + 0.04 - panelW * 0.35);
    for (let p = 0; p < 3; p++) {
      const fOff = (p - 1) * 0.055 * s;
      if (axis === "X") {
        addBox(g, 0.055, h, 0.09, x + offset + fOff, midY, z + 0.02, mats.curtainDrape);
      } else {
        addBox(g, 0.09, h, 0.055, x + 0.02, midY, z + offset + fOff, mats.curtainDrape);
      }
    }
  }
  parent.add(g);
}

function buildPainting(parent, axis, x, y, z, w, h, mats, artMat) {
  const g = new THREE.Group();
  const frameD = 0.035;
  if (axis === "X") {
    addBox(g, w + 0.05, h + 0.05, frameD, x, y, z, mats.goldFrame);
    addBox(g, w, h, 0.015, x, y, z + frameD * 0.35, mats.mattressWhite);
    addBox(g, w * 0.72, h * 0.72, 0.02, x, y, z + frameD * 0.45, artMat);
  } else {
    const sideDir = x > 0 ? -1 : 1;
    addBox(g, frameD, h + 0.05, w + 0.05, x, y, z, mats.goldFrame);
    addBox(g, 0.015, h, w, x + sideDir * frameD * 0.35, y, z, mats.mattressWhite);
    addBox(g, 0.02, h * 0.72, w * 0.72, x + sideDir * frameD * 0.45, y, z, artMat);
  }
  parent.add(g);
}

function buildTableLamp(parent, x, y, z, mats, scale = 1.0) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.1 * scale, 0.04 * scale, 14), mats.goldFrame);
  base.position.set(x, y + 0.02 * scale, z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018 * scale, 0.02 * scale, 0.22 * scale, 10), mats.goldFrame);
  stem.position.set(x, y + 0.14 * scale, z);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.15 * scale, 0.18 * scale, 16), mats.lampShade);
  shade.position.set(x, y + 0.30 * scale, z);
  g.add(base, stem, shade);
  parent.add(g);
}

function buildFloorLamp(parent, x, y, z, mats) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16), mats.metalBlack);
  base.position.set(x, y + 0.015, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.62, 10), mats.goldFrame);
  pole.position.set(x, y + 0.82, z);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.26, 18), mats.lampShade);
  shade.position.set(x, y + 1.68, z);
  g.add(base, pole, shade);
  parent.add(g);
}

function buildCeilingFan(parent, x, y, z, mats, fansOut) {
  const g = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), mats.metalBlack);
  rod.position.set(x, y + 0.12, z);
  g.add(rod);

  const hub = new THREE.Group();
  hub.position.set(x, y, z);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), mats.metalBlack);
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.03, 16), mats.lampShade);
  led.position.y = -0.05;
  hub.add(motor, led);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.11), mats.darkWalnut);
    const angle = (i * Math.PI * 2) / 3;
    blade.position.set(Math.cos(angle) * 0.33, 0, Math.sin(angle) * 0.33);
    blade.rotation.y = -angle;
    hub.add(blade);
  }
  g.add(hub);
  parent.add(g);
  fansOut.push(hub);
}

function buildDiningPendant(parent, x, y, z, mats) {
  const g = new THREE.Group();
  addBox(g, 0.85, 0.03, 0.14, x, y + 0.55, z, mats.metalBlack);
  for (const dx of [-0.28, 0, 0.28]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 8), mats.metalBlack);
    cord.position.set(x + dx, y + 0.27, z);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), mats.lampShade);
    globe.position.set(x + dx, y, z);
    g.add(cord, globe);
  }
  parent.add(g);
}

function buildHumanSeated(parent, x, floorY, z, yaw, shirtMat, mats, isDining = false) {
  const g = new THREE.Group();
  g.position.set(x, floorY, z);
  g.rotation.y = yaw;
  const seatH = isDining ? 0.47 : 0.44;
  // Thighs + lower legs + torso + head + arms
  addBox(g, 0.32, 0.11, 0.34, 0, seatH + 0.04, 0.11, mats.humanPants);
  addBox(g, 0.12, seatH, 0.12, -0.09, seatH / 2, 0.24, mats.humanPants);
  addBox(g, 0.12, seatH, 0.12, 0.09, seatH / 2, 0.24, mats.humanPants);
  addBox(g, 0.34, 0.46, 0.20, 0, seatH + 0.30, -0.02, shirtMat);
  // Arms resting forward toward table or lap
  addBox(g, 0.09, 0.09, 0.28, -0.20, seatH + 0.34, 0.12, shirtMat);
  addBox(g, 0.09, 0.09, 0.28, 0.20, seatH + 0.34, 0.12, shirtMat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), mats.humanSkin);
  head.position.set(0, seatH + 0.65, 0.01);
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.116, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.humanHair);
  hair.position.set(0, seatH + 0.67, -0.01);
  g.add(head, hair);
  parent.add(g);
}

function buildPlant(parent, x, y, z, mats, scale = 1.0) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.13 * scale, 0.34 * scale, 14), mats.potTerracotta);
  pot.position.set(x, y + 0.17 * scale, z);
  pot.castShadow = true;
  g.add(pot);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14 * scale, 10, 8), mats.foliageGreen);
    leaf.scale.set(1.2, 0.45, 0.8);
    leaf.position.set(x + Math.cos(a) * 0.14 * scale, y + (0.42 + (i % 2) * 0.12) * scale, z + Math.sin(a) * 0.14 * scale);
    leaf.castShadow = true;
    g.add(leaf);
  }
  parent.add(g);
}

function buildGardenPalm(parent, x, z, mats, scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.15 * scale, 2.3 * scale, 10), mats.darkWalnut);
  trunk.position.set(x, 1.15 * scale, z);
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(1.15 * scale, 0.06 * scale, 0.28 * scale), mats.foliageGreen);
    frond.position.set(x + Math.cos(a) * 0.62 * scale, 2.35 * scale - 0.08 * scale, z + Math.sin(a) * 0.62 * scale);
    frond.rotation.y = -a;
    frond.rotation.z = -0.25;
    frond.castShadow = true;
    g.add(frond);
  }
  parent.add(g);
}

function buildCar(parent, x, y, z, mats, bodyMat, isSuv = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const w = isSuv ? 1.82 : 1.72;
  const len = isSuv ? 4.35 : 4.15;
  const hBody = isSuv ? 0.68 : 0.56;
  const hCab = isSuv ? 0.56 : 0.46;

  // Body chassis
  addBox(g, w, hBody, len, 0, 0.24 + hBody / 2, 0, bodyMat);
  // Cabin
  const cabLen = isSuv ? len * 0.60 : len * 0.50;
  const cabZ = isSuv ? -0.22 : -0.15;
  addBox(g, w * 0.86, hCab, cabLen, 0, 0.24 + hBody + hCab / 2 - 0.02, cabZ, mats.carGlass);
  addBox(g, w * 0.84, 0.06, cabLen * 0.94, 0, 0.24 + hBody + hCab, cabZ, bodyMat);

  // Wheels + Silver Alloy Rims
  for (const wx of [-w * 0.46, w * 0.46]) {
    for (const wz of [-len * 0.31, len * 0.31]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.20, 16), mats.carWheel);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.31, wz);
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 12), mats.chrome);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.31, wz);
      g.add(tire, rim);
    }
  }
  parent.add(g);
}

function buildKitchenSuite(parent, wallX, centerZ, s, mats) {
  const g = new THREE.Group();
  const dir = s > 0 ? -1 : 1; // points inward into room from wallX
  // Upper cabinets
  addBox(g, 0.38, 0.72, 2.35, wallX + dir * 0.20, 2.28, centerZ, mats.oakWood);
  // Cooker hood + stove hob on lower counter
  addBox(g, 0.68, 0.04, 0.62, wallX + dir * 0.32, 0.98, centerZ + 0.45, mats.metalBlack);
  addBox(g, 0.50, 0.55, 0.70, wallX + dir * 0.26, 2.15, centerZ + 0.45, mats.chrome);
  // Two-door silver fridge at end of counter
  addBox(g, 0.72, 1.85, 0.76, wallX + dir * 0.38, 1.04, centerZ - 1.35, mats.chrome);
  parent.add(g);
}

function buildBedDecor(parent, cx, cz, axis, s, bedW, bedLen, mats, artMat, withNightstands = true) {
  const g = new THREE.Group();
  // Mattress, pillows & folded emerald runner
  addBox(g, bedW, 0.16, bedLen * 0.96, cx, 0.58, cz, mats.mattressWhite);
  addBox(g, bedW * 0.92, 0.05, bedLen * 0.36, cx, 0.67, cz + (axis === "S" ? 0.38 : -0.38), mats.bedThrow);
  for (const px of [-bedW * 0.24, bedW * 0.24]) {
    addBox(g, bedW * 0.38, 0.12, 0.34, cx + px, 0.70, cz + (axis === "S" ? -0.68 : 0.68), mats.mattressWhite);
  }
  if (withNightstands) {
    for (const nx of [-bedW * 0.65, bedW * 0.65]) {
      const lZ = cz + (axis === "S" ? -0.68 : 0.68);
      addBox(g, 0.42, 0.46, 0.38, cx + nx, 0.34, lZ, mats.oakWood);
      buildTableLamp(g, cx + nx, 0.57, lZ, mats, 0.78);
    }
  }
  buildPainting(g, "X", cx, 1.72, cz + (axis === "S" ? -0.92 : 0.92), 1.05, 0.68, mats, artMat);
  parent.add(g);
}

export function buildShowUnitFitout(houseTypeId) {
  const { texture: tvTexture, update: updateTv } = createAnimatedTvTexture();
  const mats = createMaterials(tvTexture);

  const lifestyleGroup = new THREE.Group();
  lifestyleGroup.name = "Interior_Lifestyle_Stage";

  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = "Ceiling_Fixtures_Stage";

  const vehiclesGroup = new THREE.Group();
  vehiclesGroup.name = "CarPorch_Vehicles_Stage";

  const fans = [];
  const ffl = 0.112;

  if (houseTypeId === "typeA") {
    for (const s of [-1, 1]) {
      // 1. Vehicles inside 7.50m x 7.30m wide Car Porch (2 cars parked comfortably side-by-side!)
      buildCar(vehiclesGroup, s * 2.15, 0.095, 2.95, mats, mats.carPaintWhite, true);
      buildCar(vehiclesGroup, s * 5.05, 0.095, 2.95, mats, mats.carPaintGrey, false);
      buildGardenPalm(vehiclesGroup, s * 9.8, 4.9, mats, 0.95);

      // 2. Floor Upgrades: Marble in Living/Dining + Oak Parquet in Bedrooms + Area Rugs
      addBox(lifestyleGroup, 3.80, 0.006, 4.78, s * 4.98, ffl + 0.003, -2.55, mats.marbleFloor);
      addBox(lifestyleGroup, 2.65, 0.012, 1.85, s * 5.05, ffl + 0.008, -2.25, mats.rugMaterial);
      addBox(lifestyleGroup, 4.25, 0.006, 2.55, s * 5.18, ffl + 0.003, -6.32, mats.tileKitchen);
      // Master Bed, Bed 2, Bed 3, Bed 4 Oak Timber Laminate
      addBox(lifestyleGroup, 2.82, 0.006, 3.35, s * 1.50, ffl + 0.003, -1.85, mats.oakFloor);
      addBox(lifestyleGroup, 2.82, 0.006, 2.55, s * 1.50, ffl + 0.003, -6.35, mats.oakFloor);
      addBox(lifestyleGroup, 2.82, 0.006, 2.45, s * 1.50, ffl + 0.003, -8.98, mats.oakFloor);
      addBox(lifestyleGroup, 2.75, 0.006, 2.85, s * 5.95, ffl + 0.003, -9.20, mats.oakFloor);

      // 3. Living Hall Hero Setup: Cushions, Fluted TV Wall, Live Glowing TV, Couple Watching TV, Painting, Lamp, Plant
      addBox(lifestyleGroup, 0.95, 0.14, 0.95, s * 5.60, 0.56, -2.65, mats.cushionEmerald);
      addBox(lifestyleGroup, 0.42, 0.34, 0.18, s * 5.15, 0.66, -2.92, mats.cushionGold);
      addBox(lifestyleGroup, 0.42, 0.34, 0.18, s * 6.05, 0.66, -2.92, mats.cushionEmerald);
      // Tea set on Coffee Table
      addBox(lifestyleGroup, 0.34, 0.03, 0.24, s * 5.50, 0.495, -1.52, mats.oakWood);
      addBox(lifestyleGroup, 0.10, 0.10, 0.10, s * 5.45, 0.55, -1.52, mats.ceramicCup);
      // Fluted Oak + Marble TV Feature Wall & Glowing 65" Screen (on X = s*3.12 partition!)
      addBox(lifestyleGroup, 0.08, 2.45, 2.15, s * 3.12, 1.35, -1.85, mats.oakWood);
      addBox(lifestyleGroup, 0.04, 0.92, 1.60, s * 3.18, 1.48, -1.85, mats.metalBlack);
      addBox(lifestyleGroup, 0.04, 0.84, 1.50, s * 3.20, 1.48, -1.85, mats.tvScreen);
      // Couple seated on L-Sofa watching TV (facing X inner TV wall!)
      buildHumanSeated(lifestyleGroup, s * 5.45, ffl, -2.55, s > 0 ? Math.PI * 0.42 : -Math.PI * 0.42, mats.humanShirtA, mats, false);
      buildHumanSeated(lifestyleGroup, s * 6.05, ffl, -2.55, s > 0 ? Math.PI * 0.46 : -Math.PI * 0.46, mats.humanShirtB, mats, false);
      buildPainting(lifestyleGroup, "Z", s * 6.84, 1.75, -1.15, 1.05, 0.72, mats, mats.paintCanvasB);
      buildFloorLamp(lifestyleGroup, s * 6.45, ffl, -3.55, mats);
      buildPlant(lifestyleGroup, s * 3.45, ffl, -0.55, mats, 1.05);

      // 4. Kitchen Cabinetry + Family Dining Vignette (at X=s*5.4, Z=-6.25)
      buildKitchenSuite(lifestyleGroup, s * 7.34, -5.9, s, mats);
      for (const dz of [-5.55, -6.95]) {
        addBox(lifestyleGroup, 0.44, 0.45, 0.44, s * 5.15, 0.34, dz, mats.oakWood);
        addBox(lifestyleGroup, 0.44, 0.42, 0.06, s * 5.15, 0.74, dz + (dz > -6.2 ? 0.19 : -0.19), mats.oakWood);
        addBox(lifestyleGroup, 0.44, 0.45, 0.44, s * 5.75, 0.34, dz, mats.oakWood);
        addBox(lifestyleGroup, 0.44, 0.42, 0.06, s * 5.75, 0.74, dz + (dz > -6.2 ? 0.19 : -0.19), mats.oakWood);
      }
      addBox(lifestyleGroup, 0.38, 0.04, 0.24, s * 5.40, 0.86, -6.25, mats.ceramicCup);
      buildHumanSeated(lifestyleGroup, s * 5.15, ffl, -5.58, 0, mats.humanShirtC, mats, true);
      buildHumanSeated(lifestyleGroup, s * 5.75, ffl, -6.92, Math.PI, mats.humanShirtA, mats, true);
      buildDiningPendant(ceilingGroup, s * 5.40, 2.28, -6.25, mats);

      // 5. Master Bedroom + Bedrooms 2, 3, 4 Staging & Wardrobes + Study Desk
      buildBedDecor(lifestyleGroup, s * 1.55, -2.35, "N", s, 1.55, 2.0, mats, mats.paintCanvasA, true);
      addBox(lifestyleGroup, 0.56, 2.25, 1.55, s * 0.42, 1.24, -2.30, mats.darkWalnut); // Wardrobe
      buildBedDecor(lifestyleGroup, s * 5.70, -9.45, "N", s, 1.15, 1.9, mats, mats.paintCanvasB, false);
      buildBedDecor(lifestyleGroup, s * 1.35, -9.15, "N", s, 1.15, 1.9, mats, mats.paintCanvasA, false);
      // Study Desk & Lamp inside Bedroom 4
      addBox(lifestyleGroup, 1.10, 0.74, 0.55, s * 1.25, 0.48, -6.12, mats.oakWood);
      buildTableLamp(lifestyleGroup, s * 1.60, 0.85, -6.12, mats, 0.7);
      addBox(lifestyleGroup, 0.34, 0.02, 0.24, s * 1.15, 0.86, -6.12, mats.metalBlack);

      // 6. Curtains & Sheers on Main Exterior Windows/Sliding Doors
      buildCurtainSet(lifestyleGroup, "X", s * 5.05, -0.22, 2.45, mats, 0.18, 2.74);
      buildCurtainSet(lifestyleGroup, "X", s * 1.50, -0.22, 1.85, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "Z", s * 6.84, -2.50, 1.25, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "Z", s * 7.28, -5.95, 1.25, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "X", s * 6.00, -10.58, 1.25, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "X", s * 1.50, -10.18, 1.25, mats, 0.85, 2.74);

      // 7. Ceiling Fans (placed in Ceiling_Fixtures_Stage so Dollhouse hides cleanly with Roof!)
      buildCeilingFan(ceilingGroup, s * 4.95, 2.82, -2.45, mats, fans);
      buildCeilingFan(ceilingGroup, s * 1.55, 2.82, -1.85, mats, fans);
    }
  } else {
    // TYPE B
    for (const s of [-1, 1]) {
      // 1. Sleek Pearl White Car parked neatly inside each Outer C-Portal Car Porch + Garden Palm
      buildCar(vehiclesGroup, s * 9.85, 0.095, 2.85, mats, mats.carPaintWhite, true);
      buildGardenPalm(vehiclesGroup, s * 3.85, 3.15, mats, 1.05);

      // 2. Floor Upgrades: Marble in Living & Oak Timber in Master + Bed 2/3/4
      addBox(lifestyleGroup, 4.55, 0.006, 3.05, s * 9.80, ffl + 0.003, -1.68, mats.marbleFloor);
      addBox(lifestyleGroup, 2.50, 0.012, 1.75, s * 8.15, ffl + 0.008, -2.05, mats.rugMaterial);
      addBox(lifestyleGroup, 3.10, 0.006, 3.00, s * 5.85, ffl + 0.003, -4.90, mats.tileKitchen);
      addBox(lifestyleGroup, 3.30, 0.006, 3.00, s * 10.40, ffl + 0.003, -4.90, mats.oakFloor);
      addBox(lifestyleGroup, 2.80, 0.006, 3.00, s * 1.50, ffl + 0.003, -1.68, mats.oakFloor);
      addBox(lifestyleGroup, 2.70, 0.006, 3.00, s * 4.40, ffl + 0.003, -1.68, mats.oakFloor);
      addBox(lifestyleGroup, 2.80, 0.006, 3.00, s * 1.50, ffl + 0.003, -4.90, mats.oakFloor);

      // 3. Living Lounge, Cushions, TV Feature Wall (X=s*11.98), Glowing TV, Couple Watching, Art & Lamp
      addBox(lifestyleGroup, 0.44, 0.34, 0.22, s * 7.20, 0.65, -1.65, mats.cushionEmerald);
      addBox(lifestyleGroup, 0.44, 0.34, 0.22, s * 8.00, 0.65, -1.65, mats.cushionGold);
      addBox(lifestyleGroup, 0.12, 0.10, 0.12, s * 7.60, 0.54, -2.55, mats.ceramicCup);
      addBox(lifestyleGroup, 0.08, 2.35, 2.00, s * 12.06, 1.32, -1.85, mats.oakWood);
      addBox(lifestyleGroup, 0.04, 0.88, 1.50, s * 12.00, 1.46, -1.85, mats.metalBlack);
      addBox(lifestyleGroup, 0.04, 0.80, 1.40, s * 11.98, 1.46, -1.85, mats.tvScreen);
      buildHumanSeated(lifestyleGroup, s * 7.35, ffl, -1.72, s > 0 ? Math.PI * 0.48 : -Math.PI * 0.48, mats.humanShirtA, mats, false);
      buildHumanSeated(lifestyleGroup, s * 7.95, ffl, -1.72, s > 0 ? Math.PI * 0.52 : -Math.PI * 0.52, mats.humanShirtB, mats, false);
      buildPainting(lifestyleGroup, "X", s * 8.20, 1.72, -3.18, 1.15, 0.72, mats, mats.paintCanvasB);
      buildFloorLamp(lifestyleGroup, s * 6.35, ffl, -2.85, mats);
      buildPlant(lifestyleGroup, s * 11.65, ffl, -0.55, mats, 1.0);

      // 4. Family Dining & Kitchen Suite (X=s*6.4, Z=-4.6)
      buildKitchenSuite(lifestyleGroup, s * 7.36, -5.1, s, mats);
      addBox(lifestyleGroup, 1.25, 0.06, 0.78, s * 5.60, 0.80, -4.45, mats.oakWood);
      for (const lz of [-3.98, -4.92]) {
        addBox(lifestyleGroup, 0.42, 0.45, 0.42, s * 5.60, 0.34, lz, mats.oakWood);
      }
      buildHumanSeated(lifestyleGroup, s * 5.35, ffl, -3.95, 0, mats.humanShirtC, mats, true);
      buildHumanSeated(lifestyleGroup, s * 5.85, ffl, -4.95, Math.PI, mats.humanShirtA, mats, true);
      buildDiningPendant(ceilingGroup, s * 5.60, 2.26, -4.45, mats);

      // 5. Master Bedroom + Beds 2, 3, 4
      buildBedDecor(lifestyleGroup, s * 10.10, -5.30, "N", s, 1.55, 1.95, mats, mats.paintCanvasA, true);
      addBox(lifestyleGroup, 0.56, 2.25, 1.50, s * 9.05, 1.24, -5.25, mats.darkWalnut);
      buildBedDecor(lifestyleGroup, s * 1.45, -1.95, "N", s, 1.15, 1.85, mats, mats.paintCanvasB, false);
      buildBedDecor(lifestyleGroup, s * 4.25, -1.95, "N", s, 1.15, 1.85, mats, mats.paintCanvasA, false);

      // 6. Curtains on Major Windows & Front D1 Doors
      buildCurtainSet(lifestyleGroup, "X", s * 10.45, -0.22, 2.45, mats, 0.18, 2.74);
      buildCurtainSet(lifestyleGroup, "Z", s * 12.04, -1.65, 1.25, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "Z", s * 12.04, -4.95, 1.85, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "X", s * 4.60, -0.22, 1.25, mats, 0.85, 2.74);
      buildCurtainSet(lifestyleGroup, "X", s * 1.50, -0.22, 1.25, mats, 0.85, 2.74);

      // 7. Ceiling Fans
      buildCeilingFan(ceilingGroup, s * 9.20, 2.82, -1.75, mats, fans);
      buildCeilingFan(ceilingGroup, s * 10.35, 2.82, -4.90, mats, fans);
    }
  }

  return {
    lifestyleGroup,
    ceilingGroup,
    vehiclesGroup,
    updateAnimation: (tick) => {
      updateTv();
      for (const fan of fans) fan.rotation.y = tick * 2.2;
    }
  };
}
