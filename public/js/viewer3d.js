import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildShowUnitFitout } from "./interiorStage.js";

const LIGHTING_PRESETS = {
  pagi: {
    skyTop: 0x7cb6de,
    skyBottom: 0xeff4f0,
    fog: 0xe6efe9,
    sunColor: 0xfff3dc,
    sunIntensity: 2.35,
    sunPos: [26, 20, 24],
    hemiSky: 0xdff2ff,
    hemiGround: 0x5c6e46,
    hemiIntensity: 0.85,
    exposure: 1.05,
    interiorGlow: 0.15
  },
  siang: {
    skyTop: 0x9bd0f5,
    skyBottom: 0xf4f6f4,
    fog: 0xeef3f0,
    sunColor: 0xffffff,
    sunIntensity: 2.6,
    sunPos: [14, 34, 18],
    hemiSky: 0xeaf6ff,
    hemiGround: 0x6a7852,
    hemiIntensity: 1.0,
    exposure: 1.08,
    interiorGlow: 0.0
  },
  senja: {
    skyTop: 0x1b2738,
    skyBottom: 0xd8875b,
    fog: 0x3a323b,
    sunColor: 0xff9a5a,
    sunIntensity: 1.75,
    sunPos: [-28, 8.5, 16],
    hemiSky: 0x6f7da3,
    hemiGround: 0x262928,
    hemiIntensity: 0.55,
    exposure: 0.98,
    interiorGlow: 2.6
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
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.15, 260);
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
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 62;
    this.controls.target.set(0, 2.2, -1.8);

    this._setupEnvironment();
    this._setupMeasureTools();

    this.loader = new GLTFLoader();
    this.modelRoot = null;
    this.layerGroups = {};
    this.layerVisibility = {};
    this.roofLiftTarget = 0;
    this.roofLiftCurrent = 0;
    this.roofBaseY = 0;
    this.singleUnitOnly = false;
    this.clipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.08);
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = null;
    this.measureMode = false;
    this.measurePoints = [];
    this.camAnim = null;
    this.autoRotate = false;
    this.currentRooms = [];
    this.fitout = null;
    this.fitoutMode = "inspirasi";
    this.warmLights = false;
    this.tourState = null;
    this._animTick = 0;
    this.disposed = false;

    this._onResize = () => this.resize();
    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (this.tourState) this.stopTour();
    };
    this._onPointerUp = (e) => this._handleClick(e);

    window.addEventListener("resize", this._onResize);
    this.renderer.domElement.addEventListener("pointerdown", this._onPointerDown);
    this.renderer.domElement.addEventListener("pointerup", this._onPointerUp);

    this.resize();
    this.setLighting("pagi");
    this._animate();
  }

  _setupEnvironment() {
    // Gradient Skydome Shader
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

    // Subtle Infinite Context Ground Apron outside the 3D lot
    const gMat = new THREE.MeshStandardMaterial({ color: 0xd9dfd8, roughness: 0.98, metalness: 0.0 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(115, 64), gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.145;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Lights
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

    // Warm Interior Room Glow Lights (activated strongly at Twilight 'senja')
    this.interiorLights = [];
    for (const [lx, ly, lz] of [
      [-5.0, 2.2, -2.5], [5.0, 2.2, -2.5],
      [-1.5, 2.2, -2.0], [1.5, 2.2, -2.0],
      [-9.5, 2.2, -1.8], [9.5, 2.2, -1.8]
    ]) {
      const pt = new THREE.PointLight(0xffcb82, 0.15, 11, 1.7);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
      this.interiorLights.push(pt);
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
    this.renderer.toneMappingExposure = cfg.exposure;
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
                (k) => obj.name === k || obj.name.startsWith(k + ":") || obj.name.startsWith(k + "_") || /^.+[0-9]+$/.test(obj.name) && obj.name.startsWith(k)
              );
              if (matchedKey) {
                if (!this.layerGroups[matchedKey]) this.layerGroups[matchedKey] = [];
                this.layerGroups[matchedKey].push(obj);
              }
            }
          });

          // Inject procedural interior lifestyle staging, curtains, humans, lighting & porch vehicles
          const resolvedType = houseTypeId || (url.includes("type-b") ? "typeB" : "typeA");
          this.fitout = buildShowUnitFitout(resolvedType);
          root.add(this.fitout.lifestyleGroup);
          root.add(this.fitout.ceilingGroup);
          root.add(this.fitout.vehiclesGroup);

          if (!this.layerGroups["Roof_Assembly"]) this.layerGroups["Roof_Assembly"] = [];
          this.layerGroups["Roof_Assembly"].push(this.fitout.ceilingGroup);
          this.layerGroups["Interior_Lifestyle"] = [this.fitout.lifestyleGroup];
          this.layerGroups["CarPorch_Vehicles"] = [this.fitout.vehiclesGroup];

          // Apply current layer visibility & clipping state
          this.modelRoot = root;
          this.scene.add(root);

          const roofNodes = this.layerGroups["Roof_Assembly"] || [];
          this.roofBaseY = roofNodes[0] ? roofNodes[0].position.y : 0;
          this.roofLiftCurrent = this.roofLiftTarget;
          this._applyRoofLift();
          this._applyLayerVisibility();
          this._applySingleUnitSlice();

          if (defaultCamera) {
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
    // Keep ceiling fans/pendants hidden unless BOTH Roof_Assembly & Interior_Lifestyle are visible
    if (this.fitout?.ceilingGroup) {
      const roofOn = this.layerVisibility["Roof_Assembly"] !== false;
      const lifestyleOn = this.layerVisibility["Interior_Lifestyle"] !== false;
      this.fitout.ceilingGroup.visible = roofOn && lifestyleOn;
    }
  }

  startTour(stops, onStep) {
    if (!stops || !stops.length) return;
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
    // Slice cleanly down X=0 party wall centerline (+X kept on right unit)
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
    if (!this.measureMode || !this.modelRoot || !this.pointerDownPos) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 5) return; // Was a camera drag, not a point click

    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(this.modelRoot, true).filter((h) => h.object.visible);
    if (!hits.length) return;

    const pt = hits[0].point.clone();
    if (this.measurePoints.length >= 2) {
      this.clearMeasurements();
    }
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
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/png");
  }

  resize() {
    if (!this.container) return;
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _updateProjectedPins() {
    if (!this.callbacks.onPinsProject || !this.currentRooms?.length) return;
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

  _animate() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._animate());

    this._animTick++;
    if (this.fitout && this._animTick % 3 === 0) {
      this.fitout.updateAnimation(this._animTick * 0.016);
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
    this.renderer.domElement.removeEventListener("pointerdown", this._onPointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this._onPointerUp);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
