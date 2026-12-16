import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildShowUnitFitout } from "./interiorStage.js";
import { Aerial360Stage } from "./aerial360.js";

const LIGHTING_PRESETS = {
  pagi: {
    skyTop: 0x7cb6de,
    skyBottom: 0xeff4f0,
    fog: 0xe6efe9,
    groundColor: 0xd9dfd8,
    sunColor: 0xfff3dc,
    sunIntensity: 2.35,
    sunPos: [26, 20, 24],
    hemiSky: 0xdff2ff,
    hemiGround: 0x5c6e46,
    hemiIntensity: 0.85,
    envIntensity: 1.0,
    exposure: 1.05,
    interiorGlow: 0.22,
    exteriorGlow: 0.0
  },
  siang: {
    skyTop: 0x9bd0f5,
    skyBottom: 0xf4f6f4,
    fog: 0xeef3f0,
    groundColor: 0xdde3dc,
    sunColor: 0xffffff,
    sunIntensity: 2.6,
    sunPos: [14, 34, 18],
    hemiSky: 0xeaf6ff,
    hemiGround: 0x6a7852,
    hemiIntensity: 1.0,
    envIntensity: 1.08,
    exposure: 1.08,
    interiorGlow: 0.05,
    exteriorGlow: 0.0
  },
  senja: {
    skyTop: 0x1b2738,
    skyBottom: 0xd8875b,
    fog: 0x3a323b,
    groundColor: 0x9ca198,
    sunColor: 0xff9a5a,
    sunIntensity: 1.75,
    sunPos: [-28, 8.5, 16],
    hemiSky: 0x6f7da3,
    hemiGround: 0x262928,
    hemiIntensity: 0.55,
    envIntensity: 0.62,
    exposure: 0.98,
    interiorGlow: 2.8,
    exteriorGlow: 2.2,
    isNight: false
  },
  malam: {
    skyTop: 0x060b1c,
    skyBottom: 0x1b2d4f,
    fog: 0x0c1529,
    groundColor: 0x252d36,
    sunColor: 0x8fb2eb,
    sunIntensity: 0.42,
    sunPos: [-22, 26, -16],
    hemiSky: 0x2f436e,
    hemiGround: 0x0c1218,
    hemiIntensity: 0.32,
    envIntensity: 0.2,
    exposure: 1.08,
    interiorGlow: 7.5,
    exteriorGlow: 8.8,
    isNight: true
  }
};

const KNOWN_LAYERS = [
  "Site_And_Ground",
  "Exterior_Shell",
  "CarPorch_Structure",
  "Interior_Partitions",
  "Doors_And_Windows",
  "Roof_Assembly",
  "Fencing_And_Gate",
  "Interior_Furniture",
  "Interior_Lifestyle",
  "CarPorch_Vehicles"
];

export class HouseViewer3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.12, 260);
    this.camera.position.set(-17.5, 7.2, 18.0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.localClippingEnabled = true;

    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 62;
    this.controls.target.set(0, 2.2, -1.8);

    this._setupEnvironment();
    this._setupMeasureTools();

    this.loader = new GLTFLoader();
    this.modelRoot = null;
    this.layerGroups = {};
    this.bed4DefaultFurniture = [];
    this.layerVisibility = {};
    this.roofLiftTarget = 0;
    this.roofLiftCurrent = 0;
    this.roofBaseY = 0;
    this.singleUnitOnly = false;
    this.clipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.08);
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = null;
    this.lastDragPos = null;
    this.isDraggingLook = false;
    this.measureMode = false;
    this.measurePoints = [];
    this.camAnim = null;
    this.autoRotate = false;
    this.currentRooms = [];
    this.fitout = null;
    this.currentTheme = "tropika";
    this.currentPackages = {};
    this.warmLights = true;
    this.tourState = null;

    // First-Person Walk Mode state (Roblox / game-like eye-level walk)
    this.walkMode = false;
    this.walkPos = new THREE.Vector3(5.05, 1.62, 10.8);
    this.walkYaw = 0;
    this.walkPitch = -0.04;
    this.walkJoystick = { x: 0, z: 0 };
    this.walkBobPhase = 0;
    this.keysDown = new Set();

    // Aerial 360° Panorama state
    this.aerialMode = false;
    this.aerialStage = new Aerial360Stage(callbacks.aerialHotspots || []);
    if (callbacks.aerialConfig?.useCustomPhoto && callbacks.aerialConfig?.customPhotoUrl) {
      this.aerialStage.loadEquirectUrl(callbacks.aerialConfig.customPhotoUrl).catch(() => {});
    }

    this._animTick = 0;
    this._lastFrameTime = performance.now();
    this.disposed = false;

    this._onResize = () => this.resize();
    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.lastDragPos = { x: e.clientX, y: e.clientY };
      if (this.walkMode || this.aerialMode) {
        this.isDraggingLook = true;
      }
      if (this.tourState) this.stopTour();
    };
    this._onPointerMove = (e) => {
      if (!this.isDraggingLook || !this.lastDragPos) return;
      const dx = e.clientX - this.lastDragPos.x;
      const dy = e.clientY - this.lastDragPos.y;
      this.lastDragPos = { x: e.clientX, y: e.clientY };
      if (this.aerialMode) {
        this.aerialStage.lookByDelta(dx, dy);
      } else if (this.walkMode) {
        this.walkYaw -= dx * 0.0045;
        this.walkPitch = Math.max(-1.05, Math.min(1.05, this.walkPitch - dy * 0.0045));
      }
    };
    this._onPointerUp = (e) => {
      this.isDraggingLook = false;
      this.lastDragPos = null;
      this._handleClick(e);
    };
    this._onWheel = (e) => {
      if (this.aerialMode) {
        e.preventDefault();
        this.aerialStage.zoomDelta(e.deltaY);
      }
    };
    this._onKeyDown = (e) => {
      if (!this.walkMode) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(k)) {
        this.keysDown.add(k);
        if (k.startsWith("arrow")) e.preventDefault();
      }
    };
    this._onKeyUp = (e) => {
      this.keysDown.delete(e.key.toLowerCase());
    };

    window.addEventListener("resize", this._onResize);
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    this.renderer.domElement.addEventListener("pointerdown", this._onPointerDown);
    this.renderer.domElement.addEventListener("wheel", this._onWheel, { passive: false });

    this.resize();
    this.setLighting("pagi");
    this._animate();
  }

  _setupEnvironment() {
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x7cb6de) },
      bottomColor: { value: new THREE.Color(0xeff4f0) }
    };
    const skyGeo = new THREE.SphereGeometry(140, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 p = modelMatrix * vec4(position, 1.0);
          vWorldPos = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.65)), 1.0);
        }
      `
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));
    this.scene.fog = new THREE.FogExp2(0xe6efe9, 0.0055);

    // Starfield & Moon for Malam (Night) mode
    this.nightSkyGroup = new THREE.Group();
    const starPositions = [];
    for (let i = 0; i < 420; i++) {
      const u = ((i * 73) % 360) * (Math.PI / 180);
      const v = 0.14 + (((i * 137) % 100) / 100) * 0.82;
      const phi = Math.acos(v);
      const r = 128;
      starPositions.push(r * Math.sin(phi) * Math.cos(u), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(u));
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xeef5ff, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.85 });
    this.nightSkyGroup.add(new THREE.Points(starGeo, starMat));

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xf4ecd2 })
    );
    moon.position.set(-46, 62, -55);
    this.nightSkyGroup.add(moon);
    this.nightSkyGroup.visible = false;
    this.scene.add(this.nightSkyGroup);

    this.groundMat = new THREE.MeshStandardMaterial({ color: 0xd9dfd8, roughness: 0.98, metalness: 0.0 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(115, 64), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.145;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x5c6e46, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3dc, 2.35);
    this.sunLight.position.set(26, 20, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    // Warm interior lights + Bedroom 4 ambient glow point
    this.interiorLights = [];
    for (const [lx, ly, lz] of [
      [-5.0, 2.2, -2.5], [5.0, 2.2, -2.5],
      [-1.5, 2.2, -2.0], [1.5, 2.2, -2.0],
      [-9.5, 2.2, -1.8], [9.5, 2.2, -1.8],
      [-1.4, 2.2, -5.8], [1.4, 2.2, -5.8]
    ]) {
      const pt = new THREE.PointLight(0xffcb82, 0.22, 11, 1.7);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
      this.interiorLights.push(pt);
    }

    // Architectural porch & gate pillar warm wash lights (visible during Senja & Malam)
    this.exteriorLights = [];
    this.exteriorLightDefsA = [
      [-3.8, 2.65, 2.8], [3.8, 2.65, 2.8],
      [-4.2, 1.9, 10.1], [4.2, 1.9, 10.1],
      [-0.8, 2.6, 0.4], [0.8, 2.6, 0.4]
    ];
    this.exteriorLightDefsB = [
      [-9.2, 2.75, 2.5], [9.2, 2.75, 2.5],
      [-9.4, 1.9, 9.6], [9.4, 1.9, 9.6],
      [-4.6, 2.6, 0.3], [4.6, 2.6, 0.3]
    ];
    for (const [lx, ly, lz] of this.exteriorLightDefsA) {
      const pt = new THREE.PointLight(0xffbd6b, 0, 14, 1.65);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
      this.exteriorLights.push(pt);
    }
  }

  _updateExteriorLightPositions(typeId) {
    const defs = typeId === "typeB" ? this.exteriorLightDefsB : this.exteriorLightDefsA;
    for (let i = 0; i < this.exteriorLights.length && i < defs.length; i++) {
      this.exteriorLights[i].position.set(...defs[i]);
    }
  }

  _setupMeasureTools() {
    this.measureGroup = new THREE.Group();
    this.scene.add(this.measureGroup);
  }

  setLighting(key) {
    this.currentLighting = key || "pagi";
    const cfg = LIGHTING_PRESETS[this.currentLighting] || LIGHTING_PRESETS.pagi;
    this.skyUniforms.topColor.value.setHex(cfg.skyTop);
    this.skyUniforms.bottomColor.value.setHex(cfg.skyBottom);
    this.scene.fog.color.setHex(cfg.fog);
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunLight.position.set(...cfg.sunPos);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    if (this.groundMat && cfg.groundColor !== undefined) {
      this.groundMat.color.setHex(cfg.groundColor);
    }
    this.scene.environmentIntensity = cfg.envIntensity ?? 1.0;
    this.renderer.toneMappingExposure = cfg.exposure;
    if (this.nightSkyGroup) {
      this.nightSkyGroup.visible = !!cfg.isNight;
    }
    this.fitout?.setLightingBoost?.(this.currentLighting);
    this._syncInteriorLights(cfg);
  }

  setWarmLights(enabled) {
    this.warmLights = !!enabled;
    const cfg = LIGHTING_PRESETS[this.currentLighting || "pagi"] || LIGHTING_PRESETS.pagi;
    this._syncInteriorLights(cfg);
  }

  _syncInteriorLights(cfg) {
    const mult = this.warmLights ? Math.max(cfg.interiorGlow, 1.85) : cfg.interiorGlow;
    for (const pt of this.interiorLights) {
      pt.intensity = mult;
    }
    const extTarget = cfg.exteriorGlow || 0;
    const extMult = this.warmLights ? extTarget : (cfg.isNight ? extTarget * 0.35 : 0);
    for (const pt of this.exteriorLights) {
      pt.intensity = extMult;
    }
  }

  setTheme(themeId) {
    this.currentTheme = themeId || "tropika";
    if (this.fitout) {
      this.fitout.applyTheme(this.currentTheme);
      this._applyLayerVisibility();
    }
  }

  setFitoutPackages(pkgMap) {
    this.currentPackages = { ...pkgMap };
    if (this.fitout) {
      this.fitout.applyPackages(this.currentPackages);
      this._applyLayerVisibility();
    }
  }

  setWalkMode(enabled, waypoint = null) {
    this.walkMode = !!enabled;
    this.keysDown.clear();
    if (this.walkMode) {
      this.aerialMode = false;
      this.stopTour();
      this.setAutoRotate(false);
      this.controls.enabled = false;
      this.camAnim = null;
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      if (waypoint) {
        this.jumpWalkTo(waypoint);
      } else {
        this._syncWalkCamera();
      }
    } else {
      this.controls.enabled = !this.aerialMode;
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
    }
  }

  jumpWalkTo(waypoint) {
    if (!waypoint) return;
    this.walkPos.set(...waypoint.pos);
    this.walkYaw = waypoint.yaw || 0;
    this.walkPitch = waypoint.pitch || -0.04;
    this._syncWalkCamera();
  }

  setWalkJoystick(vx, vz) {
    this.walkJoystick.x = vx;
    this.walkJoystick.z = vz;
  }

  _syncWalkCamera() {
    const bob = Math.sin(this.walkBobPhase) * 0.015;
    this.camera.position.set(this.walkPos.x, 1.62 + bob, this.walkPos.z);
    const lookTarget = new THREE.Vector3(
      this.walkPos.x - Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
      1.62 + bob + Math.sin(this.walkPitch),
      this.walkPos.z - Math.cos(this.walkYaw) * Math.cos(this.walkPitch)
    );
    this.camera.lookAt(lookTarget);
  }

  setAerialMode(enabled) {
    this.aerialMode = !!enabled;
    if (this.aerialMode) {
      this.walkMode = false;
      this.stopTour();
      this.controls.enabled = false;
    } else {
      this.controls.enabled = !this.walkMode;
    }
  }

  lookAtAerialHotspot(azimuthDeg, pitchDeg) {
    this.aerialStage.lookAtSpot(azimuthDeg, pitchDeg);
  }

  resetAerialView() {
    this.aerialStage.resetView();
  }

  async loadAerialPhotoFile(file) {
    return this.aerialStage.loadCustomFile(file);
  }

  resetAerialPhoto() {
    this.aerialStage.resetProcedural();
  }

  async loadModel(url, defaultCamera, rooms = [], houseTypeId = null) {
    if (this.callbacks.onLoading) this.callbacks.onLoading(true, null);
    this.currentRooms = rooms;
    this.clearMeasurements();

    if (this.modelRoot) {
      this.scene.remove(this.modelRoot);
      this.modelRoot = null;
    }
    this.fitout = null;
    this.layerGroups = {};
    this.bed4DefaultFurniture = [];

    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                if (obj.material.transparent) {
                  obj.castShadow = false;
                  obj.material.depthWrite = false;
                }
                obj.material.side = THREE.FrontSide;
              }
            }
            if (obj.name) {
              const matchedKey = KNOWN_LAYERS.find(
                (k) => obj.name === k || obj.name.startsWith(k + ":") || obj.name.startsWith(k + "_") || (/^.+[0-9]+$/.test(obj.name) && obj.name.startsWith(k))
              );
              if (matchedKey) {
                if (!this.layerGroups[matchedKey]) this.layerGroups[matchedKey] = [];
                this.layerGroups[matchedKey].push(obj);
              }
            }
          });

          const resolvedType = houseTypeId || (url.includes("type-b") ? "typeB" : "typeA");
          root.updateMatrixWorld(true);
          const furnNodes = this.layerGroups["Interior_Furniture"] || [];
          const box = new THREE.Box3();
          const center = new THREE.Vector3();
          for (const fn of furnNodes) {
            fn.traverse((m) => {
              if (!m.isMesh) return;
              box.setFromObject(m);
              box.getCenter(center);
              const inBed4A = resolvedType === "typeA" && Math.abs(center.x) < 2.95 && center.z < -4.95 && center.z > -7.65;
              const inBed4B = resolvedType === "typeB" && Math.abs(center.x) < 2.95 && center.z < -3.35 && center.z > -6.55;
              if (inBed4A || inBed4B) {
                this.bed4DefaultFurniture.push(m);
              }
            });
          }

          this.fitout = buildShowUnitFitout(resolvedType);
          this._updateExteriorLightPositions(resolvedType);
          this.fitout.applyTheme(this.currentTheme);
          this.fitout.applyPackages(this.currentPackages);
          this.fitout.setLightingBoost?.(this.currentLighting);

          root.add(this.fitout.lifestyleGroup);
          root.add(this.fitout.ceilingGroup);
          root.add(this.fitout.vehiclesGroup);

          if (!this.layerGroups["Roof_Assembly"]) this.layerGroups["Roof_Assembly"] = [];
          this.layerGroups["Roof_Assembly"].push(this.fitout.ceilingGroup);
          this.layerGroups["Interior_Lifestyle"] = [this.fitout.lifestyleGroup];
          this.layerGroups["CarPorch_Vehicles"] = [this.fitout.vehiclesGroup];

          this.modelRoot = root;
          this.scene.add(root);

          const roofNodes = this.layerGroups["Roof_Assembly"] || [];
          this.roofBaseY = roofNodes[0] ? roofNodes[0].position.y : 0;
          this.roofLiftCurrent = this.roofLiftTarget;
          this._applyRoofLift();
          this._applyLayerVisibility();
          this._applySingleUnitSlice();

          if (defaultCamera && !this.walkMode && !this.aerialMode) {
            this.flyTo(defaultCamera.pos, defaultCamera.target, false);
          }

          if (this.callbacks.onLoading) this.callbacks.onLoading(false, null);
          resolve(Object.keys(this.layerGroups));
        },
        undefined,
        (err) => {
          const msg = err?.message || "Gagal memuatkan fail model 3D GLB.";
          if (this.callbacks.onLoading) this.callbacks.onLoading(false, msg);
          reject(err);
        }
      );
    });
  }

  setLayerVisibilityMap(map) {
    this.layerVisibility = { ...map };
    this._applyLayerVisibility();
  }

  _applyLayerVisibility() {
    for (const [key, nodes] of Object.entries(this.layerGroups)) {
      const visible = this.layerVisibility[key] !== false;
      for (const n of nodes) n.visible = visible;
    }
    if (this.fitout?.ceilingGroup) {
      const roofOn = this.layerVisibility["Roof_Assembly"] !== false;
      const lifestyleOn = this.layerVisibility["Interior_Lifestyle"] !== false;
      this.fitout.ceilingGroup.visible = roofOn && lifestyleOn && this.fitout.hasCeilingDecor();
    }
    const hideBed4Default = !!this.currentPackages?.gamingStudio || this.currentTheme === "gaming";
    for (const m of this.bed4DefaultFurniture) {
      m.visible = !hideBed4Default && this.layerVisibility["Interior_Furniture"] !== false;
    }
  }

  startTour(stops, onStep) {
    if (!stops || !stops.length) return;
    if (this.walkMode) this.setWalkMode(false);
    this.aerialMode = false;
    this.controls.enabled = true;
    this.tourState = { stops, idx: 0, holdFrames: 170, timer: 165, onStep };
  }

  stopTour() {
    if (!this.tourState) return;
    const cb = this.tourState.onStep;
    this.tourState = null;
    if (cb) cb(null);
  }

  setRoofLift(meters) {
    this.roofLiftTarget = meters;
  }

  _applyRoofLift() {
    const roofNodes = this.layerGroups["Roof_Assembly"] || [];
    for (const n of roofNodes) {
      n.position.y = this.roofBaseY + this.roofLiftCurrent;
    }
  }

  setSingleUnitMode(enabled, side = "right") {
    this.singleUnitOnly = enabled;
    this.clipPlane.set(new THREE.Vector3(side === "right" ? 1 : -1, 0, 0), 0.0);
    this._applySingleUnitSlice();
  }

  _applySingleUnitSlice() {
    if (!this.modelRoot) return;
    this.modelRoot.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material.clippingPlanes = this.singleUnitOnly ? [this.clipPlane] : [];
        obj.material.side = this.singleUnitOnly ? THREE.DoubleSide : THREE.FrontSide;
        obj.material.needsUpdate = true;
      }
    });
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 0.85;
  }

  setMeasureMode(enabled) {
    this.measureMode = enabled;
    if (!enabled) this.clearMeasurements();
  }

  clearMeasurements() {
    this.measurePoints = [];
    while (this.measureGroup.children.length > 0) {
      this.measureGroup.remove(this.measureGroup.children[0]);
    }
    if (this.callbacks.onMeasureUpdate) this.callbacks.onMeasureUpdate(null);
  }

  _handleClick(e) {
    if (this.walkMode || this.aerialMode || !this.measureMode || !this.modelRoot || !this.pointerDownPos) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 5) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.modelRoot, true).filter((h) => h.object.visible);
    if (!hits.length) return;

    const pt = hits[0].point.clone();
    if (this.measurePoints.length >= 2) this.clearMeasurements();
    this.measurePoints.push(pt);

    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf4c542 })
    );
    marker.position.copy(pt);
    this.measureGroup.add(marker);

    if (this.measurePoints.length === 2) {
      const [a, b] = this.measurePoints;
      const lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xf4c542, depthTest: false });
      const line = new THREE.Line(lineGeo, lineMat);
      line.renderOrder = 999;
      this.measureGroup.add(line);

      const distM = a.distanceTo(b);
      const distFt = distM * 3.28084;
      if (this.callbacks.onMeasureUpdate) {
        this.callbacks.onMeasureUpdate({
          meters: distM.toFixed(2),
          feet: distFt.toFixed(2),
          dx: Math.abs(b.x - a.x).toFixed(2),
          dy: Math.abs(b.y - a.y).toFixed(2),
          dz: Math.abs(b.z - a.z).toFixed(2)
        });
      }
    } else if (this.callbacks.onMeasureUpdate) {
      this.callbacks.onMeasureUpdate({ pending: true });
    }
  }

  flyTo(pos, target, smooth = true) {
    if (this.walkMode) this.setWalkMode(false);
    if (this.aerialMode) this.setAerialMode(false);
    if (!smooth) {
      this.camera.position.set(...pos);
      this.controls.target.set(...target);
      this.controls.update();
      this.camAnim = null;
      return;
    }
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...target),
      progress: 0
    };
  }

  captureScreenshotDataUrl() {
    if (this.aerialMode) {
      this.renderer.render(this.aerialStage.scene, this.aerialStage.camera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.renderer.domElement.toDataURL("image/png");
  }

  resize() {
    if (!this.container) return;
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.aerialStage.setAspect(w / h);
    this.renderer.setSize(w, h);
  }

  _updateProjectedPins() {
    if (!this.callbacks.onPinsProject || !this.currentRooms?.length || this.aerialMode) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const projected = this.currentRooms.map((rm) => {
      const v = new THREE.Vector3(...rm.pos);
      v.project(this.camera);
      const visible = v.z >= -1 && v.z <= 1;
      return {
        id: rm.id,
        name: rm.name,
        size: rm.size,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible
      };
    });
    this.callbacks.onPinsProject(projected);
  }

  _updateAerialPins() {
    if (!this.callbacks.onAerialHotspotsProject || !this.aerialMode) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.callbacks.onAerialHotspotsProject(
      this.aerialStage.projectHotspots(w, h),
      this.aerialStage.getYawDeg()
    );
  }

  _stepWalk(dt) {
    let moveFwd = this.walkJoystick.z;
    let moveStrafe = this.walkJoystick.x;
    if (this.keysDown.has("w") || this.keysDown.has("arrowup")) moveFwd += 1;
    if (this.keysDown.has("s") || this.keysDown.has("arrowdown")) moveFwd -= 1;
    if (this.keysDown.has("d") || this.keysDown.has("arrowright")) moveStrafe += 1;
    if (this.keysDown.has("a") || this.keysDown.has("arrowleft")) moveStrafe -= 1;

    if (Math.abs(moveFwd) > 0.02 || Math.abs(moveStrafe) > 0.02) {
      const sprint = this.keysDown.has("shift") ? 1.7 : 1.0;
      const speed = 3.5 * sprint * dt;
      const mag = Math.hypot(moveFwd, moveStrafe);
      const nf = moveFwd / Math.max(1, mag);
      const ns = moveStrafe / Math.max(1, mag);

      const sinY = Math.sin(this.walkYaw);
      const cosY = Math.cos(this.walkYaw);
      // Forward vector = (-sinY, -cosY), Right vector = (cosY, -sinY)
      const dx = (-sinY * nf + cosY * ns) * speed;
      const dz = (-cosY * nf - sinY * ns) * speed;
      this.walkPos.x = Math.max(-16.5, Math.min(16.5, this.walkPos.x + dx));
      this.walkPos.z = Math.max(-14.5, Math.min(13.8, this.walkPos.z + dz));
      this.walkBobPhase += dt * 11.0;
    }
    this._syncWalkCamera();
  }

  _animate() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._animate());

    const now = performance.now();
    const dt = Math.min(0.06, (now - this._lastFrameTime) / 1000);
    this._lastFrameTime = now;
    this._animTick++;

    if (this.aerialMode) {
      if (this.autoRotate) this.aerialStage.stepAutoPan();
      this.renderer.render(this.aerialStage.scene, this.aerialStage.camera);
      this._updateAerialPins();
      return;
    }

    if (this.fitout && this._animTick % 3 === 0) {
      this.fitout.updateAnimation(this._animTick * 0.016);
    }

    if (this.walkMode) {
      this._stepWalk(dt);
      this.renderer.render(this.scene, this.camera);
      this._updateProjectedPins();
      return;
    }

    if (this.tourState && !this.camAnim) {
      this.tourState.timer++;
      if (this.tourState.timer >= this.tourState.holdFrames) {
        const stop = this.tourState.stops[this.tourState.idx];
        if (this.tourState.onStep) this.tourState.onStep(stop);
        if (stop.liftRoof !== undefined && this.callbacks.onTourRoof) {
          this.callbacks.onTourRoof(!!stop.liftRoof);
        }
        this.flyTo(stop.pos, stop.target, true);
        this.tourState.timer = 0;
        this.tourState.idx = (this.tourState.idx + 1) % this.tourState.stops.length;
      }
    }

    if (Math.abs(this.roofLiftCurrent - this.roofLiftTarget) > 0.005) {
      this.roofLiftCurrent += (this.roofLiftTarget - this.roofLiftCurrent) * 0.12;
      this._applyRoofLift();
    }

    if (this.camAnim) {
      this.camAnim.progress = Math.min(1, this.camAnim.progress + 0.045);
      const t = 1 - Math.pow(1 - this.camAnim.progress, 3);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, t);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, t);
      if (this.camAnim.progress >= 1) this.camAnim = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this._updateProjectedPins();
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    this.renderer.domElement.removeEventListener("pointerdown", this._onPointerDown);
    this.renderer.domElement.removeEventListener("wheel", this._onWheel);
    this.controls.dispose();
    this.aerialStage.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
