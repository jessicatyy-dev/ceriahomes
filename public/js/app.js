import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import htm from "htm";
import {
  BRAND_CONFIG,
  PROJECT_INFO,
  HOUSE_TYPES,
  ROOM_THEMES,
  FITOUT_PACKAGES_5D,
  FITOUT_SPEC_TIERS,
  LOAN_PRESETS,
  LOAN_DEFAULT_REF_PRICES,
  MASTERPLAN_LOTS,
  WALK_WAYPOINTS,
  AERIAL_360_DATA
} from "./projectData.js";
import { HouseViewer3D } from "./viewer3d.js";
import { qrSvgMarkup } from "./qrSvg.js";
import { recordWalkthroughReel } from "./reelRecorder.js";

const ACTIVE_BRAND = BRAND_CONFIG || {};
const FEATURE_FLAGS = {
  enable5DConfig: true,
  enableThemes: true,
  enableWalkMode: true,
  enableAerial360: true,
  enableNightMode: true,
  enableMeasureTool: true,
  enableMasterplan: true,
  enableLoanCalculator: true,
  enableKioskMode: true,
  enableReelRecorder: true,
  enableCadDownloads: true,
  enableBrochureDownload: true,
  enableFlyerDownload: true,
  ...(ACTIVE_BRAND.features || {})
};

function hexToRgbTriplet(hex, fallback = "13, 38, 27") {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function applyBrandThemeVars(themeColors) {
  if (!themeColors || typeof document === "undefined") return;
  const root = document.documentElement.style;
  const map = {
    "--emerald-950": themeColors.primary950,
    "--emerald-900": themeColors.primary900,
    "--emerald-800": themeColors.primary800,
    "--emerald-700": themeColors.primary700,
    "--gold-500": themeColors.accent500,
    "--gold-400": themeColors.accent400,
    "--gold-200": themeColors.accent200,
    "--cream-50": themeColors.surface50,
    "--cream-100": themeColors.surface100,
    "--cream-200": themeColors.surface200
  };
  for (const [k, v] of Object.entries(map)) {
    if (v) root.setProperty(k, v);
  }
  if (themeColors.primary950) {
    root.setProperty("--emerald-950-rgb", hexToRgbTriplet(themeColors.primary950));
  }
}

const html = htm.bind(React.createElement);

function calcMonthlyInstallment(principal, annualRatePct, years) {
  if (!principal || principal <= 0 || !years) return 0;
  const r = annualRatePct / 100 / 12;
  const n = years * 12;
  if (r === 0) return Math.round(principal / n);
  return Math.round((principal * r) / (1 - Math.pow(1 + r, -n)));
}

function groupPairs(lots) {
  const out = [];
  for (let i = 0; i < lots.length; i += 2) {
    out.push(lots.slice(i, i + 2));
  }
  return out;
}

const DEFAULT_LAYERS = [
  { key: "Roof_Assembly", label: "Bumbung Genting 20°, Kipas & Tangki Polytank", defaultOn: true },
  { key: "CarPorch_Structure", label: "Struktur & Tiang RC Anjung Kereta", defaultOn: true },
  { key: "CarPorch_Vehicles", label: "Simulasi Parkir Kereta & Landskap Laman", defaultOn: true },
  { key: "Interior_Lifestyle", label: "Pakej ID: Langsir, Lukisan, TV, Lampu & Manusia", defaultOn: true },
  { key: "Interior_Furniture", label: "Susun Atur Perabot & Kelengkapan Bilik", defaultOn: true },
  { key: "Exterior_Shell", label: "Dinding Luar & Dinding Api BOMBA (450mm)", defaultOn: true },
  { key: "Interior_Partitions", label: "Dinding Dalaman Bilik (Aras Rasuk 3.0m)", defaultOn: true },
  { key: "Doors_And_Windows", label: "Tingkap W1–W4 & Pintu D1–D4 (Jadual MBK)", defaultOn: true },
  { key: "Fencing_And_Gate", label: "Pagar 1500mm, Gate Ayun 4m, Peti Surat & Kebuk Sampah", defaultOn: true },
  { key: "Site_And_Ground", label: "Tapak, Jalan 40', Parit OSD 600mm, Septik & Bomba", defaultOn: true }
];

function getInitialParams() {
  const sp = new URLSearchParams(window.location.search);
  const t = sp.get("type") === "typeB" ? "typeB" : "typeA";
  const v = sp.get("view") || "hero";
  const th = ROOM_THEMES[sp.get("theme")] ? sp.get("theme") : "tropika";
  const light = ["pagi", "siang", "senja", "malam"].includes(sp.get("light")) ? sp.get("light") : "pagi";
  const hud = sp.get("hud") !== "0";
  const kiosk = sp.get("kiosk") === "1";
  return { t, v, th, light, hud, kiosk };
}

function formatRM(num) {
  return `RM ${Number(num || 0).toLocaleString("en-MY")}`;
}

function VirtualJoystick({ onMove }) {
  const baseRef = useRef(null);
  const activePtrRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxR = 28;

  const updateFromClient = (clientX, clientY) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    // Forward is up (-dy), strafe right is +dx
    onMove(dx / maxR, -dy / maxR);
  };

  const reset = () => {
    activePtrRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return html`
    <div className="walk-joystick-wrap">
      <div
        ref=${baseRef}
        className="walk-joystick-base"
        onPointerDown=${(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          activePtrRef.current = e.pointerId;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove=${(e) => {
          if (activePtrRef.current !== e.pointerId) return;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp=${(e) => {
          if (activePtrRef.current !== e.pointerId) return;
          reset();
        }}
        onPointerCancel=${reset}
      >
        <div
          className="walk-joystick-knob"
          style=${{
            transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`
          }}
        ></div>
      </div>
      <div className="walk-joystick-label">Kayu Gerak / WASD</div>
    </div>
  `;
}

function App() {
  const init = useRef(getInitialParams());
  const [selectedType, setSelectedType] = useState(init.current.t);
  const house = HOUSE_TYPES[selectedType];

  const viewportRef = useRef(null);
  const viewerRef = useRef(null);
  const aerialInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [activeCam, setActiveCam] = useState(
    init.current.v === "aerial" || init.current.v === "walk" || init.current.v === "walk_bed4"
      ? "hero"
      : init.current.v
  );
  const [lighting, setLighting] = useState(init.current.light);
  const [roofOpen, setRoofOpen] = useState(init.current.v === "dollhouse");
  const [roofLiftMeters, setRoofLiftMeters] = useState(0);
  const [singleUnit, setSingleUnit] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measureResult, setMeasureResult] = useState(null);
  const [showPins, setShowPins] = useState(init.current.v === "dollhouse");
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [sidebarTab, setSidebarTab] = useState("rooms");
  const [activeRenderIdx, setActiveRenderIdx] = useState(0);
  const [planTab, setPlanTab] = useState("planColor");
  const [siteTab, setSiteTab] = useState("sitePlan");
  const [buyerMode, setBuyerMode] = useState("inspirasi");
  const [warmLights, setWarmLights] = useState(true);
  const [tourStep, setTourStep] = useState(null);

  // New interactive showroom states
  const [themeId, setThemeId] = useState(init.current.th);
  const [pkgState, setPkgState] = useState(() => {
    const base = Object.fromEntries(FITOUT_PACKAGES_5D.map((p) => [p.id, p.defaultOn]));
    if (ROOM_THEMES[init.current.th]?.autoEnableGamingPackage || init.current.v === "walk_bed4") {
      base.gamingStudio = true;
    }
    return base;
  });
  const [walkMode, setWalkMode] = useState(init.current.v === "walk" || init.current.v === "walk_bed4");
  const [aerialMode, setAerialMode] = useState(init.current.v === "aerial");
  const [selectedAerialSpot, setSelectedAerialSpot] = useState(AERIAL_360_DATA.hotspots[0]);
  const [aerialCustomLoaded, setAerialCustomLoaded] = useState(false);

  // Kiosk Sales Gallery Mode, QR Mobile Handoff & 16:9 / 9:16 Reel Recorder states
  const [kioskMode, setKioskMode] = useState(init.current.kiosk && FEATURE_FLAGS.enableKioskMode);
  const [showQrModal, setShowQrModal] = useState(false);
  const [reelRecording, setReelRecording] = useState(null);

  // Masterplan lot selector + financing calculator states
  const defaultLotCode = ACTIVE_BRAND.loanUi?.defaultLotCode || "A-01";
  const [selectedLot, setSelectedLot] = useState(
    () => MASTERPLAN_LOTS.find((l) => l.code === defaultLotCode) || MASTERPLAN_LOTS[0]
  );
  const [lotExplicitlyChosen, setLotExplicitlyChosen] = useState(false);
  const [lotFilter, setLotFilter] = useState("all");
  const [loanMode, setLoanMode] = useState("lppsa");
  const [basePrice, setBasePrice] = useState(LOAN_DEFAULT_REF_PRICES[init.current.t] || 380000);
  const [customPriceEdited, setCustomPriceEdited] = useState(false);
  const [bumiDiscount, setBumiDiscount] = useState(false);
  const [includeIdInLoan, setIncludeIdInLoan] = useState(false);
  const [loanYears, setLoanYears] = useState(35);
  const [netSalary, setNetSalary] = useState(ACTIVE_BRAND.loanUi?.defaultNetSalary || 4800);

  const pendingCamRef = useRef(null);
  const [layers, setLayers] = useState(() =>
    Object.fromEntries(DEFAULT_LAYERS.map((l) => [l.key, l.defaultOn]))
  );

  // Inquiry form state
  const [formState, setFormState] = useState({ name: "", phone: "", unitType: "Type A (40' x 70')", message: "" });
  const [submitStatus, setSubmitStatus] = useState(null);

  // Update projected pins directly via DOM refs to avoid 60fps React re-renders
  const pinElsRef = useRef({});
  const aerialPinElsRef = useRef({});

  // Compute live 5D BoQ selection & matching spec tier
  const boqSummary = useMemo(() => {
    const selectedItems = FITOUT_PACKAGES_5D.filter((p) => pkgState[p.id]).map((p) => ({
      id: p.id,
      label: p.shortLabel,
      fullLabel: p.label,
      qty: p.qtyByType[selectedType],
      price: p.priceByType[selectedType]
    }));
    const totalRM = selectedItems.reduce((acc, it) => acc + it.price, 0);
    const totalFormatted = formatRM(totalRM);
    const monthlyAddOnRM = Math.round(totalRM * 0.00449);
    return { selectedItems, totalRM, totalFormatted, monthlyAddOnRM };
  }, [pkgState, selectedType]);

  const activeSpecTier = useMemo(() => {
    for (const t of FITOUT_SPEC_TIERS) {
      const match = FITOUT_PACKAGES_5D.every((p) => !!pkgState[p.id] === !!t.pkgMap[p.id]);
      if (match) return t;
    }
    return { id: "custom", label: "Kustom", badge: "Pilihan BoQ" };
  }, [pkgState]);

  const loanSummary = useMemo(() => {
    const preset = LOAN_PRESETS[loanMode] || LOAN_PRESETS.lppsa;
    const netHousePrice = Math.round(basePrice * (bumiDiscount ? 0.93 : 1));
    const houseLoanRM = Math.round(netHousePrice * preset.ltv);
    const depositRM = netHousePrice - houseLoanRM;
    const combinedLoanRM = houseLoanRM + (includeIdInLoan ? boqSummary.totalRM : 0);
    const monthlyHouseRM = calcMonthlyInstallment(houseLoanRM, preset.rate, loanYears);
    const monthlyCombinedRM = calcMonthlyInstallment(combinedLoanRM, preset.rate, loanYears);
    const dsrPct = netSalary > 0 ? Math.min(120, Math.round((monthlyCombinedRM / netSalary) * 100)) : 0;
    const dsrStatus =
      dsrPct <= 55
        ? { label: "Layak Tinggi (Selesa)", cls: "good" }
        : dsrPct <= 68
          ? { label: "Sederhana / Pertimbang Gabung Nama", cls: "warn" }
          : { label: "Tinggi — Cadang Gabung Pemohon / Tambah Tempoh", cls: "high" };
    return {
      preset,
      netHousePrice,
      houseLoanRM,
      depositRM,
      combinedLoanRM,
      monthlyHouseRM,
      monthlyCombinedRM,
      dsrPct,
      dsrStatus
    };
  }, [loanMode, basePrice, bumiDiscount, includeIdInLoan, loanYears, netSalary, boqSummary.totalRM]);

  const activeTheme = ROOM_THEMES[themeId] || ROOM_THEMES.tropika;

  useEffect(() => {
    applyBrandThemeVars(ACTIVE_BRAND.themeColors);
    if (PROJECT_INFO?.title) {
      document.title = `${PROJECT_INFO.title} — ${ACTIVE_BRAND.brandBadge || PROJECT_INFO.developer}`;
    }
  }, []);

  // Kiosk gallery attract loop: engage smooth orbit after 20s idle when untouched
  useEffect(() => {
    if (!kioskMode) return undefined;
    let idleTimer = null;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!walkMode && !aerialMode && !reelRecording && viewerRef.current) {
          setAutoRotate(true);
          viewerRef.current.setAutoRotate(true);
        }
      }, 20000);
    };
    resetIdle();
    window.addEventListener("pointerdown", resetIdle, { passive: true });
    window.addEventListener("keydown", resetIdle);
    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener("pointerdown", resetIdle);
      window.removeEventListener("keydown", resetIdle);
    };
  }, [kioskMode, walkMode, aerialMode, reelRecording]);

  useEffect(() => {
    if (!viewportRef.current) return;
    const viewer = new HouseViewer3D(viewportRef.current, {
      aerialHotspots: AERIAL_360_DATA.hotspots,
      aerialConfig: AERIAL_360_DATA,
      onLoading: (isBusy, err) => {
        setLoading(isBusy);
        setLoadError(err || null);
      },
      onMeasureUpdate: (res) => setMeasureResult(res),
      onTourRoof: (lift) => {
        setRoofOpen(lift);
        setShowPins(lift);
        setLayers((prev) => ({ ...prev, Roof_Assembly: !lift }));
      },
      onPinsProject: (projected) => {
        for (const p of projected) {
          const el = pinElsRef.current[p.id];
          if (!el) continue;
          if (!p.visible) {
            el.style.display = "none";
          } else {
            el.style.display = "block";
            el.style.left = `${p.x}px`;
            el.style.top = `${p.y}px`;
          }
        }
      },
      onAerialHotspotsProject: (projected) => {
        for (const p of projected) {
          const el = aerialPinElsRef.current[p.id];
          if (!el) continue;
          if (!p.visible) {
            el.style.display = "none";
          } else {
            el.style.display = "inline-flex";
            el.style.left = `${p.x}px`;
            el.style.top = `${p.y}px`;
          }
        }
      }
    });
    viewerRef.current = viewer;
    window.__CERIA_VIEWER = viewer;

    if (init.current.v === "aerial") {
      viewer.setAerialMode(true);
    }

    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  // Load selected GLB model when switching Type A / Type B
  useEffect(() => {
    if (!customPriceEdited) {
      setBasePrice(LOAN_DEFAULT_REF_PRICES[selectedType] || 380000);
    }
    const v = viewerRef.current;
    if (!v) return;
    const isInitialLoad = init.current && !v.modelRoot;
    const requestedCam = pendingCamRef.current;
    pendingCamRef.current = null;
    const baseCamKey =
      init.current.v === "aerial" || init.current.v === "walk" || init.current.v === "walk_bed4"
        ? "hero"
        : init.current.v;
    const targetCamKey = requestedCam && house.cameras[requestedCam]
      ? requestedCam
      : (isInitialLoad && house.cameras[baseCamKey] ? baseCamKey : "hero");
    const camCfg = house.cameras[targetCamKey];
    const openRoofNow = !!camCfg.liftRoof && !walkMode;

    setSelectedRoom(null);
    setActiveRenderIdx(0);
    setTourStep(null);
    v.stopTour();
    setActiveCam(targetCamKey);
    setRoofOpen(openRoofNow);
    setShowPins(openRoofNow);
    setRoofLiftMeters(0);
    v.setRoofLift(0);

    const nextLayers = { ...layers, Roof_Assembly: !openRoofNow };
    setLayers(nextLayers);
    v.setLayerVisibilityMap(nextLayers);
    v.setWarmLights(warmLights);
    v.setTheme(themeId);
    v.setFitoutPackages(pkgState);

    v.loadModel(house.glbUrl, camCfg, house.rooms, house.id)
      .then(() => {
        if (walkMode) {
          const wantBed4 = init.current.v === "walk_bed4";
          const wps = WALK_WAYPOINTS[house.id] || [];
          const wp = wantBed4 ? wps.find((w) => w.id === "bed4") || wps[0] : wps[0];
          v.setWalkMode(true, wp);
        }
      })
      .catch(() => {});
  }, [selectedType]);

  useEffect(() => {
    viewerRef.current?.setWarmLights(warmLights);
  }, [warmLights]);

  useEffect(() => {
    viewerRef.current?.setLighting(lighting);
    if (lighting === "malam" || lighting === "senja") {
      setWarmLights(true);
    }
  }, [lighting]);

  useEffect(() => {
    viewerRef.current?.setLayerVisibilityMap(layers);
  }, [layers]);

  useEffect(() => {
    viewerRef.current?.setTheme(themeId);
  }, [themeId]);

  useEffect(() => {
    viewerRef.current?.setFitoutPackages(pkgState);
  }, [pkgState]);

  const handleBuyerMode = (mode) => {
    setBuyerMode(mode);
    const isId = mode === "inspirasi";
    setWarmLights(isId);
    setLayers((prev) => ({
      ...prev,
      Interior_Lifestyle: isId,
      Interior_Furniture: isId,
      CarPorch_Vehicles: isId
    }));
  };

  const handleSelectTheme = (nextThemeId) => {
    setThemeId(nextThemeId);
    handleBuyerMode("inspirasi");
    if (ROOM_THEMES[nextThemeId]?.autoEnableGamingPackage) {
      setPkgState((prev) => ({ ...prev, furniture: true, gamingStudio: true }));
    }
  };

  const handlePackageToggle = (pkgId, checked) => {
    handleBuyerMode("inspirasi");
    setPkgState((prev) => ({ ...prev, [pkgId]: checked }));
  };

  const handleSelectSpecTier = (tier) => {
    setPkgState({ ...tier.pkgMap });
    const hasAny = Object.values(tier.pkgMap).some(Boolean);
    handleBuyerMode(hasAny ? "inspirasi" : "asal");
  };

  const handleSelectLot = (lot) => {
    setSelectedLot(lot);
    setLotExplicitlyChosen(true);
    if (!customPriceEdited) {
      setBasePrice(LOAN_DEFAULT_REF_PRICES[lot.typeId] || 380000);
    }
  };

  const handleInspectLotIn3D = (lot) => {
    handleSelectLot(lot);
    setAerialMode(false);
    setWalkMode(false);
    viewerRef.current?.setAerialMode(false);
    viewerRef.current?.setWalkMode(false);
    setSingleUnit(true);
    viewerRef.current?.setSingleUnitMode(true, lot.pairSide);
    if (selectedType === lot.typeId) {
      handleCameraPreset("hero");
    } else {
      pendingCamRef.current = "hero";
      setSelectedType(lot.typeId);
    }
    document.getElementById("viewer3d")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleWalkToggle = (forceState = null) => {
    const v = viewerRef.current;
    if (!v) return;
    const next = forceState !== null ? forceState : !walkMode;
    setWalkMode(next);
    if (next) {
      setAerialMode(false);
      setTourStep(null);
      setMeasureMode(false);
      v.setMeasureMode(false);
      setRoofOpen(false);
      setShowPins(false);
      setRoofLiftMeters(0);
      v.setRoofLift(0);
      setLayers((prev) => ({ ...prev, Roof_Assembly: true }));
      const wp = WALK_WAYPOINTS[house.id]?.[0];
      v.setWalkMode(true, wp);
    } else {
      v.setWalkMode(false);
      const cfg = house.cameras[activeCam] || house.cameras.hero;
      v.flyTo(cfg.pos, cfg.target, true);
    }
  };

  const handleAerialToggle = (forceState = null) => {
    const v = viewerRef.current;
    if (!v) return;
    const next = forceState !== null ? forceState : !aerialMode;
    setAerialMode(next);
    if (next) {
      setWalkMode(false);
      setTourStep(null);
      setMeasureMode(false);
      v.setMeasureMode(false);
      v.setAerialMode(true);
      setSelectedAerialSpot(AERIAL_360_DATA.hotspots[0]);
    } else {
      v.setAerialMode(false);
      const cfg = house.cameras[activeCam] || house.cameras.hero;
      v.flyTo(cfg.pos, cfg.target, true);
    }
  };

  const handleAerialFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !viewerRef.current) return;
    try {
      await viewerRef.current.loadAerialPhotoFile(file);
      setAerialCustomLoaded(true);
    } catch {
      // Ignore invalid image error cleanly
    }
    e.target.value = "";
  };

  const handleTourToggle = () => {
    const v = viewerRef.current;
    if (!v) return;
    if (tourStep) {
      v.stopTour();
      setTourStep(null);
    } else {
      setWalkMode(false);
      setAerialMode(false);
      handleBuyerMode("inspirasi");
      v.startTour(house.tourStops, (step) => setTourStep(step));
    }
  };

  const handleRoofToggle = (openRoof) => {
    setRoofOpen(openRoof);
    setShowPins(openRoof);
    if (openRoof) {
      if (walkMode) setWalkMode(false);
      setLayers((prev) => ({ ...prev, Roof_Assembly: false }));
      setRoofLiftMeters(0);
      viewerRef.current?.setRoofLift(0);
    } else {
      setLayers((prev) => ({ ...prev, Roof_Assembly: true }));
      setRoofLiftMeters(0);
      viewerRef.current?.setRoofLift(0);
    }
  };

  const handleRoofSlider = (val) => {
    const m = parseFloat(val);
    setRoofLiftMeters(m);
    if (m > 0 && !layers.Roof_Assembly) {
      setLayers((prev) => ({ ...prev, Roof_Assembly: true }));
    }
    setRoofOpen(m > 1.2);
    viewerRef.current?.setRoofLift(m);
  };

  const handleCameraPreset = (camKey) => {
    const cfg = house.cameras[camKey];
    if (!cfg || !viewerRef.current) return;
    setAerialMode(false);
    setWalkMode(false);
    setActiveCam(camKey);
    setSelectedRoom(null);
    if (cfg.liftRoof) {
      handleRoofToggle(true);
    } else if (roofOpen && roofLiftMeters === 0) {
      handleRoofToggle(false);
    }
    viewerRef.current.flyTo(cfg.pos, cfg.target, true);
  };

  const openRenderIn3D = (typeKey, camKey) => {
    setAerialMode(false);
    setWalkMode(false);
    if (selectedType === typeKey) {
      handleCameraPreset(camKey);
    } else {
      pendingCamRef.current = camKey;
      setSelectedType(typeKey);
    }
    setSidebarTab("poster");
    document.getElementById("viewer3d")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleRoomClick = (room) => {
    setAerialMode(false);
    setSelectedRoom(room.id);
    if (walkMode) {
      const wp = WALK_WAYPOINTS[house.id]?.find((w) => w.id === room.id);
      if (wp) {
        viewerRef.current?.jumpWalkTo(wp);
        return;
      }
      setWalkMode(false);
    }
    if (room.liftRoof) {
      handleRoofToggle(true);
    }
    viewerRef.current?.flyTo(room.cam, room.pos, true);
  };

  const handleSingleUnitToggle = () => {
    const next = !singleUnit;
    setSingleUnit(next);
    viewerRef.current?.setSingleUnitMode(next, "right");
  };

  const handleAutoRotateToggle = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    viewerRef.current?.setAutoRotate(next);
  };

  const handleMeasureToggle = () => {
    const next = !measureMode;
    if (next) {
      setWalkMode(false);
      setAerialMode(false);
      viewerRef.current?.setWalkMode(false);
      viewerRef.current?.setAerialMode(false);
    }
    setMeasureMode(next);
    viewerRef.current?.setMeasureMode(next);
  };

  const handleSnapshot = () => {
    if (!viewerRef.current) return;
    const url = viewerRef.current.captureScreenshotDataUrl();
    const slug = (ACTIVE_BRAND.siteSlug || "showroom").toUpperCase();
    const a = document.createElement("a");
    a.href = url;
    a.download = aerialMode ? `${slug}_Aerial360_View.png` : `${slug}_${house.id}_${themeId}_${lighting}_3D.png`;
    a.click();
  };

  const handleRecordReel = async (aspect) => {
    if (reelRecording || !viewerRef.current) return;
    setReelRecording({ aspect, progress: 0 });
    try {
      await recordWalkthroughReel({
        viewer: viewerRef.current,
        house,
        brandConfig: ACTIVE_BRAND,
        projectInfo: PROJECT_INFO,
        aspect,
        onProgress: (p) => setReelRecording({ aspect, progress: p }),
        onRoofSync: (open) => handleRoofToggle(open),
        onLightingSync: (lt) => setLighting(lt)
      });
    } finally {
      setReelRecording(null);
    }
  };

  const buildQuoteText = () => {
    const unitLabel = selectedType === "typeA" ? "Type A (40' x 70')" : "Type B (54'-58' x 51')";
    const lines = boqSummary.selectedItems.map((it) => `• ${it.label} (${it.qty}): ${formatRM(it.price)}`);
    const lotLine = lotExplicitlyChosen && selectedLot
      ? `Unit Lot Dipilih: ${selectedLot.code} (${selectedLot.pt} • ${selectedLot.lotTag})`
      : null;
    const finLine = `Pembiayaan: ${loanSummary.preset.label} (${loanYears} thn) • Anggaran ${formatRM(loanSummary.monthlyCombinedRM)}/bln`;
    return [
      `Sebut Harga 5D KPH3 — ${unitLabel}`,
      lotLine,
      `Peringkat & Tema: Pakej ${activeSpecTier.label} • ${activeTheme.label}`,
      lines.length ? lines.join("\n") : "• Unit Standard Pemaju (Tiada pakej ID tambahan)",
      `Jumlah Pakej 5D: ${boqSummary.totalFormatted} (Anggaran +${formatRM(boqSummary.monthlyAddOnRM)}/bln)`,
      finLine
    ]
      .filter(Boolean)
      .join("\n");
  };

  const handleApplyQuoteToForm = () => {
    const unitLabel = selectedType === "typeA" ? "Type A (40' x 70')" : "Type B (54'-58' x 51')";
    setFormState((prev) => ({
      ...prev,
      unitType: unitLabel,
      message: buildQuoteText()
    }));
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
  };

  const waPhone = ACTIVE_BRAND.whatsappPhone || "601111338185";
  const whatsappQuoteHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(buildQuoteText())}`;
  const qrTargetUrl = `${(ACTIVE_BRAND.publicUrl || window.location.origin).replace(/\/$/, "")}/?type=${selectedType}&theme=${themeId}&light=${lighting}`;
  const qrSvgHtml = useMemo(() => (showQrModal ? qrSvgMarkup(qrTargetUrl, { size: 180 }) : ""), [showQrModal, qrTargetUrl]);

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    setSubmitStatus({ busy: true });
    try {
      const payload = {
        ...formState,
        selectedLot: lotExplicitlyChosen && selectedLot ? `${selectedLot.code} (${selectedLot.pt})` : null,
        theme: themeId,
        specTier: activeSpecTier.id,
        financing: {
          mode: loanSummary.preset.id,
          years: loanYears,
          netHousePrice: loanSummary.netHousePrice,
          monthlyEstimatedRM: loanSummary.monthlyCombinedRM
        },
        fitoutQuote: {
          totalRM: boqSummary.totalRM,
          totalFormatted: boqSummary.totalFormatted,
          monthlyAddOnRM: boqSummary.monthlyAddOnRM,
          packages: boqSummary.selectedItems.map((it) => ({
            id: it.id,
            label: it.label,
            qty: it.qty,
            price: it.price
          }))
        }
      };
      const resp = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      setSubmitStatus({ ok: true, message: data.message || "Terima kasih! Pertanyaan telah direkodkan." });
    } catch {
      setSubmitStatus({
        ok: true,
        message: "Sila hubungi terus talian jualan kami melalui WhatsApp atau panggilan di bawah untuk pengesahan pantas."
      });
    }
  };

  return html`
    <div className=${`${!init.current.hud ? "hud-hidden" : ""} ${kioskMode ? "kiosk-mode" : ""}`.trim()}>
      <!-- Top Navigation Bar -->
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-badge">${ACTIVE_BRAND.brandBadge || "CERIA HOMES"}</div>
            <div className="brand-titles">
              <h1>${PROJECT_INFO.title}</h1>
              <span>${PROJECT_INFO.subtitle}${ACTIVE_BRAND.navSubtitleSuffix ? ` • ${ACTIVE_BRAND.navSubtitleSuffix}` : ""}</span>
            </div>
          </div>

          <nav className="nav-links">
            ${!kioskMode
              ? html`<${React.Fragment}>
                  <a className="nav-link" href="#viewer3d" onClick=${() => handleAerialToggle(false)}>Paparan 3D</a>
                  ${FEATURE_FLAGS.enableAerial360
                    ? html`<a
                        className="nav-link"
                        href="#viewer3d"
                        onClick=${() => {
                          handleAerialToggle(true);
                        }}
                      >
                        360° Udara
                      </a>`
                    : null}
                  ${FEATURE_FLAGS.enableMasterplan
                    ? html`<a className="nav-link" href="#masterplan">${MASTERPLAN_LOTS.length} Unit & Pinjaman</a>`
                    : null}
                  <a className="nav-link" href="#gallery3d">Galeri Render</a>
                  <a className="nav-link" href="#floorplans">Pelan & Brosur</a>
                  <a className="nav-link" href="#specs">Spesifikasi</a>
                  <a className="cta-btn" href="#contact">Hubungi Kami</a>
                <//>`
              : null}
            ${FEATURE_FLAGS.enableKioskMode
              ? html`<${React.Fragment}>
                  <button
                    type="button"
                    className="nav-kiosk-btn"
                    onClick=${() => setShowQrModal(true)}
                  >
                    Imbas QR 📱
                  </button>
                  <button
                    type="button"
                    className=${`nav-kiosk-btn ${kioskMode ? "active" : ""}`}
                    onClick=${() => setKioskMode((k) => !k)}
                  >
                    ${kioskMode ? "Tutup Mod Kiosk" : "Mod Kiosk"}
                  </button>
                <//>`
              : null}
          </nav>
        </div>
      </header>

      <!-- Main Interactive 3D Viewer Stage -->
      <section id="viewer3d" className="viewer-section">
        <div className="viewer-shell">
          <div className="viewport-container">
            <div ref=${viewportRef} className="viewport-canvas-wrap"></div>

            <!-- Projected 3D Room Pins -->
            ${showPins && !measureMode && !aerialMode && !walkMode
              ? html`<div className="room-pins-layer">
                  ${house.rooms.map(
                    (rm) => html`
                      <button
                        key=${rm.id}
                        ref=${(el) => (pinElsRef.current[rm.id] = el)}
                        className=${`room-pin ${selectedRoom === rm.id ? "selected" : ""}`}
                        onClick=${() => handleRoomClick(rm)}
                        title=${`${rm.name} (${rm.size})`}
                      >
                        ${rm.name}
                      </button>
                    `
                  )}
                </div>`
              : null}

            <!-- Aerial 360° Projected Hotspots -->
            ${aerialMode
              ? html`<div className="room-pins-layer">
                  ${AERIAL_360_DATA.hotspots.map(
                    (spot) => html`
                      <button
                        key=${spot.id}
                        ref=${(el) => (aerialPinElsRef.current[spot.id] = el)}
                        className=${`aerial-pin ${selectedAerialSpot?.id === spot.id ? "active" : ""}`}
                        onClick=${() => {
                          setSelectedAerialSpot(spot);
                          viewerRef.current?.lookAtAerialHotspot(spot.azimuthDeg, spot.pitchDeg);
                        }}
                      >
                        <span>${spot.title}</span>
                        <small>${spot.dist}</small>
                      </button>
                    `
                  )}
                </div>`
              : null}

            <!-- Top Floating HUD Controls -->
            <div className="hud-top-bar">
              <div className="hud-cluster">
                <div className="type-switcher">
                  <button
                    className=${`type-pill ${selectedType === "typeA" && !aerialMode ? "active" : ""}`}
                    onClick=${() => {
                      setAerialMode(false);
                      viewerRef.current?.setAerialMode(false);
                      setSelectedType("typeA");
                    }}
                  >
                    <span>TYPE A • 40' × 70'</span>
                    <small>22 Unit Semi-D</small>
                  </button>
                  <button
                    className=${`type-pill ${selectedType === "typeB" && !aerialMode ? "active" : ""}`}
                    onClick=${() => {
                      setAerialMode(false);
                      viewerRef.current?.setAerialMode(false);
                      setSelectedType("typeB");
                    }}
                  >
                    <span>TYPE B • 54'–58' × 51'</span>
                    <small>6 Unit Ekstra Lebar</small>
                  </button>
                </div>

                <div className="glass-bar">
                  <button
                    className=${`hud-btn ${!aerialMode && buyerMode === "inspirasi" ? "active" : ""}`}
                    onClick=${() => {
                      handleAerialToggle(false);
                      handleBuyerMode("inspirasi");
                    }}
                    title="Show-Unit lengkap perabot, langsir, TV, lampu & manusia"
                  >
                    Inspirasi ID
                  </button>
                  <button
                    className=${`hud-btn ${!aerialMode && buyerMode === "asal" ? "active" : ""}`}
                    onClick=${() => {
                      handleAerialToggle(false);
                      handleBuyerMode("asal");
                    }}
                    title="Lihat unit standard serahan pemaju tanpa perabot tambahan"
                  >
                    Unit Asal
                  </button>
                  ${FEATURE_FLAGS.enableWalkMode
                    ? html`<button
                        className=${`hud-btn ${walkMode ? "active" : ""}`}
                        onClick=${() => handleWalkToggle()}
                        title="Masuk mod berjalan aras mata manusia (WASD / Anak Panah / Joystick Mobile)"
                      >
                        ${walkMode ? "Keluar Walk" : "Jalan Kaki (FPS)"}
                      </button>`
                    : null}
                  ${FEATURE_FLAGS.enableAerial360
                    ? html`<button
                        className=${`hud-btn ${aerialMode ? "active" : ""}`}
                        onClick=${() => handleAerialToggle()}
                        title="Teroka panorama udara 360° tapak & kemudahan sekitar"
                      >
                        360° Udara
                      </button>`
                    : null}
                  <button
                    className=${`hud-btn ${tourStep ? "active" : ""}`}
                    onClick=${handleTourToggle}
                    title="Mulakan lawatan kamera automatik ke setiap bilik utama"
                  >
                    ${tourStep ? "Henti Lawatan" : "Lawatan Auto"}
                  </button>
                </div>

                ${!aerialMode
                  ? html`<div className="glass-bar">
                      <button
                        className=${`hud-btn ${roofOpen ? "active" : ""}`}
                        onClick=${() => handleRoofToggle(!roofOpen)}
                        title="Buka atau tutup bumbung untuk melihat susun atur bilik dalaman"
                      >
                        ${roofOpen ? "Tutup Bumbung" : "Pelan Dalam"}
                      </button>
                      <button
                        className=${`hud-btn ${singleUnit ? "active" : ""}`}
                        onClick=${handleSingleUnitToggle}
                      >
                        ${singleUnit ? "Mod Seunit" : "Berkembar"}
                      </button>
                      <button
                        className=${`hud-btn ${warmLights ? "active" : ""}`}
                        onClick=${() => setWarmLights(!warmLights)}
                      >
                        Lampu
                      </button>
                      ${FEATURE_FLAGS.enableMeasureTool
                        ? html`<button
                            className=${`hud-btn danger ${measureMode ? "active" : ""}`}
                            onClick=${handleMeasureToggle}
                          >
                            Ukur 3D
                          </button>`
                        : null}
                    </div>`
                  : null}
              </div>

              <div className="hud-cluster">
                ${!aerialMode
                  ? html`<div className="glass-bar">
                      ${[
                        { k: "pagi", label: "Pagi" },
                        { k: "siang", label: "Siang" },
                        { k: "senja", label: "Senja" },
                        ...(FEATURE_FLAGS.enableNightMode ? [{ k: "malam", label: "Malam" }] : [])
                      ].map(
                        (l) => html`
                          <button
                            key=${l.k}
                            className=${`hud-btn ${lighting === l.k ? "active" : ""}`}
                            onClick=${() => setLighting(l.k)}
                          >
                            ${l.label}
                          </button>
                        `
                      )}
                    </div>`
                  : null}

                <div className="glass-bar">
                  ${!aerialMode && (FEATURE_FLAGS.enable5DConfig || FEATURE_FLAGS.enableThemes)
                    ? html`<button
                        className=${`hud-btn ${sidebarTab === "config5d" ? "active" : ""}`}
                        onClick=${() => setSidebarTab("config5d")}
                        title="Tukar tema Moden Tropika / Japandi / Gaming & kira harga 5D"
                      >
                        Tema: ${activeTheme.label} (${boqSummary.totalFormatted})
                      </button>`
                    : null}
                  <button
                    className=${`hud-btn ${autoRotate ? "active" : ""}`}
                    onClick=${handleAutoRotateToggle}
                  >
                    Putar Auto
                  </button>
                  <button className="hud-btn" onClick=${handleSnapshot} title="Muat turun gambar 3D PNG">
                    Simpan Foto
                  </button>
                </div>
              </div>
            </div>

            <!-- Walk Mode Banner + Room Teleports + Mobile Joystick -->
            ${walkMode && !aerialMode
              ? html`<${React.Fragment}>
                  <div className="walk-hud-banner">
                    <span>🚶 <strong>Mod Jalan Kaki (Aras Mata 1.62m)</strong> • WASD / Seret Pandang:</span>
                    ${(WALK_WAYPOINTS[house.id] || []).map(
                      (wp) => html`
                        <button
                          key=${wp.id}
                          className="walk-wp-btn"
                          onClick=${() => viewerRef.current?.jumpWalkTo(wp)}
                        >
                          ${wp.label}
                        </button>
                      `
                    )}
                    <button className="hud-btn" onClick=${() => handleWalkToggle(false)}>Tamat</button>
                  </div>
                  <${VirtualJoystick}
                    onMove=${(vx, vz) => viewerRef.current?.setWalkJoystick(vx, vz)}
                  />
                <//>`
              : null}

            <!-- Aerial 360° Info Card + Custom Drone Panorama Upload -->
            ${aerialMode
              ? html`<${React.Fragment}>
                  <div className="tour-banner">
                    <span>🛸 <strong>${AERIAL_360_DATA.altitudeLabel}</strong></span>
                    <input
                      ref=${aerialInputRef}
                      type="file"
                      accept="image/*"
                      style=${{ display: "none" }}
                      onChange=${handleAerialFileUpload}
                    />
                    <button className="walk-wp-btn" onClick=${() => aerialInputRef.current?.click()}>
                      Muat Naik Foto Dron 360°
                    </button>
                    ${aerialCustomLoaded
                      ? html`<button
                          className="walk-wp-btn"
                          onClick=${() => {
                            viewerRef.current?.resetAerialPhoto();
                            setAerialCustomLoaded(false);
                          }}
                        >
                          Guna CGI Asal
                        </button>`
                      : null}
                    <button className="hud-btn" onClick=${() => handleAerialToggle(false)}>Model Rumah 3D</button>
                  </div>

                  ${selectedAerialSpot
                    ? html`
                        <div className="aerial-info-card">
                          <h4>${selectedAerialSpot.title} • ${selectedAerialSpot.dist}</h4>
                          <p>${selectedAerialSpot.desc}</p>
                          ${selectedAerialSpot.actionType
                            ? html`<button
                                className="boq-action-btn primary"
                                style=${{ width: "100%" }}
                                onClick=${() => {
                                  setAerialMode(false);
                                  viewerRef.current?.setAerialMode(false);
                                  setSelectedType(selectedAerialSpot.actionType);
                                }}
                              >
                                Buka Model 3D ${selectedAerialSpot.actionType === "typeA" ? "Type A" : "Type B"} →
                              </button>`
                            : null}
                        </div>
                      `
                    : null}
                <//>`
              : null}

            ${tourStep && !walkMode && !aerialMode
              ? html`
                  <div className="tour-banner">
                    <span>✨ <strong>${tourStep.title}</strong></span>
                    <button className="hud-btn" onClick=${handleTourToggle}>Tamat</button>
                  </div>
                `
              : null}

            ${measureMode && !walkMode && !aerialMode
              ? html`
                  <div className="measure-banner mono">
                    ${!measureResult || measureResult.pending
                      ? html`<span>Klik ${!measureResult ? "titik pertama" : "titik kedua"} pada model 3D…</span>`
                      : html`
                          <span>
                            Jarak: <strong>${measureResult.meters} m</strong> (${measureResult.feet} ft)
                            • ΔX ${measureResult.dx}m • ΔZ ${measureResult.dy}m
                          </span>
                        `}
                    <button className="hud-btn" onClick=${() => viewerRef.current?.clearMeasurements()}>Reset</button>
                  </div>
                `
              : null}

            ${reelRecording
              ? html`<div className="reel-recording-pill mono">
                  <span>● Merakam Video ${reelRecording.aspect}… ${reelRecording.progress}%</span>
                </div>`
              : null}

            ${kioskMode && !walkMode && !aerialMode
              ? html`<div className="kiosk-banner-pill">
                  <span>🖥️ Galeri Jualan Interaktif • Sentuh untuk putar / zum</span>
                  <button type="button" className="walk-wp-btn" onClick=${() => setShowQrModal(true)}>
                    Bawa Pulang di Telefon (QR) →
                  </button>
                </div>`
              : null}

            <!-- Bottom Camera Dock -->
            <div className="hud-bottom-bar">
              <div className="camera-dock">
                ${aerialMode
                  ? AERIAL_360_DATA.hotspots.map(
                      (spot) => html`
                        <button
                          key=${spot.id}
                          className=${`hud-btn ${selectedAerialSpot?.id === spot.id ? "active" : ""}`}
                          onClick=${() => {
                            setSelectedAerialSpot(spot);
                            viewerRef.current?.lookAtAerialHotspot(spot.azimuthDeg, spot.pitchDeg);
                          }}
                        >
                          ${spot.dist}
                        </button>
                      `
                    )
                  : Object.entries(house.cameras).map(
                      ([key, cam]) => html`
                        <button
                          key=${key}
                          className=${`hud-btn ${activeCam === key && !selectedRoom && !walkMode ? "active" : ""}`}
                          onClick=${() => handleCameraPreset(key)}
                        >
                          ${cam.label}
                        </button>
                      `
                    )}
              </div>
              <div className="hint-badge">
                ${aerialMode
                  ? "Seret untuk pandang 360° • Tatal untuk zum"
                  : walkMode
                    ? "WASD / Joystick untuk jalan • Seret skrin untuk toleh"
                    : "Seret untuk putar • Tatal untuk zum • Klik kanan untuk geser"}
              </div>
            </div>

            ${loading || loadError
              ? html`
                  <div className="viewer-loading">
                    ${loadError
                      ? html`<p style=${{ color: "#ffb4a4", fontWeight: 700 }}>${loadError}</p>`
                      : html`
                          <div className="spinner"></div>
                          <div>Memuatkan Model CAD 3D ${house.label}…</div>
                        `}
                  </div>
                `
              : null}
          </div>

          <!-- Right Architectural Inspector & 5D Configurator Sidebar -->
          <aside className="inspector-sidebar">
            <div className="inspector-tabs">
              <button
                className=${`inspector-tab ${sidebarTab === "rooms" ? "active" : ""}`}
                onClick=${() => setSidebarTab("rooms")}
              >
                Bilik & Saiz
              </button>
              ${FEATURE_FLAGS.enable5DConfig || FEATURE_FLAGS.enableThemes
                ? html`<button
                    className=${`inspector-tab ${sidebarTab === "config5d" ? "active" : ""}`}
                    onClick=${() => setSidebarTab("config5d")}
                  >
                    Tema & 5D
                  </button>`
                : null}
              <button
                className=${`inspector-tab ${sidebarTab === "layers" ? "active" : ""}`}
                onClick=${() => setSidebarTab("layers")}
              >
                Lapisan
              </button>
              <button
                className=${`inspector-tab ${sidebarTab === "poster" ? "active" : ""}`}
                onClick=${() => setSidebarTab("poster")}
              >
                Render
              </button>
            </div>

            <div className="inspector-body">
              <div className="metric-grid">
                <div className="metric-card">
                  <label>Luas Tanah (Lot)</label>
                  <strong className="mono">${house.lotSizeFt}</strong>
                </div>
                <div className="metric-card">
                  <label>Luas Lulus MBK</label>
                  <strong className="mono">${house.builtUpM2} <small style=${{ fontWeight: 500, opacity: 0.78 }}>(${house.unitsCount} Unit)</small></strong>
                </div>
                <div className="metric-card">
                  <label>Binaan Utama</label>
                  <strong className="mono" style=${{ fontSize: "0.75rem" }}>${house.buildingFootprint}</strong>
                </div>
                <div className="metric-card">
                  <label>Kelulusan Pelan</label>
                  <strong>Sah MBK & BOMBA</strong>
                </div>
              </div>

              ${sidebarTab === "rooms"
                ? html`
                    <div>
                      <h3 className="panel-heading">Ruang Dalaman & Dimensi (${house.label})</h3>
                      <div className="room-list">
                        ${house.rooms.map(
                          (rm) => html`
                            <button
                              key=${rm.id}
                              className=${`room-item ${selectedRoom === rm.id ? "active" : ""}`}
                              onClick=${() => handleRoomClick(rm)}
                            >
                              <div className="room-item-top">
                                <span>${rm.name}</span>
                                <span style=${{ fontSize: "0.7rem", opacity: 0.72 }}>${rm.en}</span>
                              </div>
                              <small className="mono">${rm.size}</small>
                            </button>
                          `
                        )}
                      </div>

                      <div className="fitout-5d-card" style=${{ cursor: "pointer" }} onClick=${() => setSidebarTab("config5d")}>
                        <div className="fitout-5d-head">
                          <span>Anggaran ID 5D (${activeTheme.label})</span>
                          <strong className="mono">${boqSummary.totalFormatted}</strong>
                        </div>
                        <div style=${{ fontSize: "0.71rem", color: "rgba(255,255,255,0.78)", display: "flex", justifyContent: "space-between" }}>
                          <span>${boqSummary.selectedItems.length} item dipilih • ~+${formatRM(boqSummary.monthlyAddOnRM)}/bln</span>
                          <span style=${{ color: "#dec078", fontWeight: 700 }}>Ubah Suai →</span>
                        </div>
                      </div>
                    </div>
                  `
                : null}

              ${sidebarTab === "config5d"
                ? html`
                    <div>
                      <h3 className="panel-heading">1. Pilih Tema Rekaan Dalaman</h3>
                      <div className="theme-cards-grid">
                        ${Object.values(ROOM_THEMES).map(
                          (th) => html`
                            <button
                              key=${th.id}
                              type="button"
                              className=${`theme-card ${themeId === th.id ? "active" : ""}`}
                              onClick=${() => handleSelectTheme(th.id)}
                            >
                              <div className="theme-card-top">
                                <strong>${th.label}</strong>
                                <span className="theme-badge">${th.badge}</span>
                              </div>
                              <p>${th.desc}</p>
                              <div className="swatch-strip">
                                ${th.swatches.map(
                                  (sw) => html`
                                    <span
                                      key=${sw.name}
                                      className="swatch-dot"
                                      title=${sw.name}
                                      style=${{ background: sw.hex }}
                                    ></span>
                                  `
                                )}
                              </div>
                            </button>
                          `
                        )}
                      </div>

                      <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                        <h3 className="panel-heading" style=${{ margin: 0 }}>2. Pakej Silver / Gold & 5D (${house.label})</h3>
                        <button
                          type="button"
                          className="walk-wp-btn"
                          onClick=${() => {
                            handleWalkToggle(true);
                            const bed4 = (WALK_WAYPOINTS[house.id] || []).find((w) => w.id === "bed4");
                            if (bed4) viewerRef.current?.jumpWalkTo(bed4);
                          }}
                        >
                          Masuk Bilik 4 →
                        </button>
                      </div>

                      <div className="tier-pills">
                        ${FITOUT_SPEC_TIERS.map(
                          (tier) => html`
                            <button
                              key=${tier.id}
                              type="button"
                              className=${`tier-pill ${activeSpecTier.id === tier.id ? "active" : ""}`}
                              onClick=${() => handleSelectSpecTier(tier)}
                              title=${tier.badge}
                            >
                              <strong>${tier.label}</strong>
                              <small>${tier.badge}</small>
                            </button>
                          `
                        )}
                      </div>

                      <div className="boq-list">
                        ${FITOUT_PACKAGES_5D.map((pkg) => {
                          const checked = !!pkgState[pkg.id];
                          const price = pkg.priceByType[selectedType];
                          return html`
                            <label key=${pkg.id} className=${`boq-item ${checked ? "checked" : ""}`}>
                              <input
                                type="checkbox"
                                checked=${checked}
                                onChange=${(e) => handlePackageToggle(pkg.id, e.target.checked)}
                              />
                              <div>
                                <div className="boq-meta-top">
                                  <span>${pkg.shortLabel}</span>
                                  <span className="boq-price mono">${formatRM(price)}</span>
                                </div>
                                <div className="boq-spec">${pkg.spec}</div>
                                <span className="boq-qty mono">BoQ: ${pkg.qtyByType[selectedType]}</span>
                              </div>
                            </label>
                          `;
                        })}
                      </div>

                      <div className="boq-total-box">
                        <div className="boq-total-row">
                          <span>Jumlah Pakej ${activeSpecTier.label} (5D)</span>
                          <strong className="mono">${boqSummary.totalFormatted}</strong>
                        </div>
                        <div style=${{ fontSize: "0.69rem", color: "rgba(255,255,255,0.74)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span>${loanSummary.preset.label}: ${formatRM(loanSummary.monthlyCombinedRM)}/bln</span>
                          <a href="#masterplan" style=${{ color: "#dec078", fontWeight: 700, textDecoration: "none" }}>Kira LPPSA / Plot →</a>
                        </div>
                        <div className="boq-actions">
                          <button type="button" className="boq-action-btn primary" onClick=${handleApplyQuoteToForm}>
                            Hantar Sebut Harga
                          </button>
                          <a className="boq-action-btn wa" href=${whatsappQuoteHref} target="_blank" rel="noreferrer">
                            WhatsApp Quote →
                          </a>
                        </div>
                      </div>
                    </div>
                  `
                : null}

              ${sidebarTab === "layers"
                ? html`
                    <div>
                      <div className="slider-box">
                        <label>
                          <span>Angkat Bumbung (Exploded Lift)</span>
                          <span className="mono">+${roofLiftMeters.toFixed(1)} m</span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="6.5"
                          step="0.25"
                          value=${roofLiftMeters}
                          onChange=${(e) => handleRoofSlider(e.target.value)}
                        />
                      </div>
                      <h3 className="panel-heading">Kawalan Komponen 3D</h3>
                      ${DEFAULT_LAYERS.map(
                        (layer) => html`
                          <label key=${layer.key} className="layer-toggle-row">
                            <span>${layer.label}</span>
                            <input
                              type="checkbox"
                              checked=${layers[layer.key] !== false}
                              onChange=${(e) =>
                                setLayers((prev) => ({ ...prev, [layer.key]: e.target.checked }))
                              }
                            />
                          </label>
                        `
                      )}
                    </div>
                  `
                : null}

              ${sidebarTab === "poster"
                ? html`
                    <div>
                      <h3 className="panel-heading">Padanan Render 3D (${house.label})</h3>
                      <p style=${{ fontSize: "0.76rem", color: "rgba(255,255,255,0.78)", marginTop: 0, lineHeight: 1.45 }}>
                        Klik mana-mana render seni bina di bawah untuk melaraskan kamera 3D interaktif ke sudut yang sepadan:
                      </p>
                      <div className="sidebar-render-list">
                        ${house.renders.map(
                          (rnd) => html`
                            <button
                              key=${rnd.id}
                              type="button"
                              className=${`sidebar-render-card ${activeCam === rnd.camKey ? "active" : ""}`}
                              onClick=${() => handleCameraPreset(rnd.camKey)}
                            >
                              <img src=${rnd.src} alt=${`${house.label} - ${rnd.label}`} />
                              <div className="sidebar-render-meta">
                                <span>${rnd.label}</span>
                                <small>Lihat dalam 3D →</small>
                              </div>
                            </button>
                          `
                        )}
                      </div>

                      ${FEATURE_FLAGS.enableReelRecorder
                        ? html`
                            <div className="reel-rec-card">
                              <h4>Perekod Video &amp; Reel Sosmed (${house.label})</h4>
                              <p style=${{ fontSize: "0.71rem", color: "rgba(255,255,255,0.78)", margin: 0, lineHeight: 1.4 }}>
                                Rakam klip lawatan automatik siap tajuk projek &amp; pencahayaan siang-malam untuk WhatsApp, TikTok &amp; Reels.
                              </p>
                              <div className="reel-rec-btns">
                                <button
                                  type="button"
                                  className="boq-action-btn primary"
                                  disabled=${!!reelRecording}
                                  onClick=${() => handleRecordReel("16:9")}
                                >
                                  ${reelRecording?.aspect === "16:9" ? `Merakam ${reelRecording.progress}%` : "🎬 Walkthrough 16:9"}
                                </button>
                                <button
                                  type="button"
                                  className="boq-action-btn wa"
                                  disabled=${!!reelRecording}
                                  onClick=${() => handleRecordReel("9:16")}
                                >
                                  ${reelRecording?.aspect === "9:16" ? `Merakam ${reelRecording.progress}%` : "📱 Social Reel 9:16"}
                                </button>
                              </div>
                            </div>
                          `
                        : null}
                    </div>
                  `
                : null}
            </div>
          </aside>
        </div>
      </section>

      <!-- Editorial Brand Story & Summary Banner -->
      <section className="content-band">
        <div className="emerald-hero-banner">
          <div>
            <div style=${{ fontSize: "0.75rem", letterSpacing: "0.14em", textTransform: "uppercase", color: "#f3e4bc", marginBottom: "6px", fontWeight: 700 }}>
              Freehold • Bebas Tangga (Step-Free) • Berpagar &amp; Kalis Api BOMBA • 5 Min ke Hospital
            </div>
            <h2 className="serif"><em>${PROJECT_INFO.tagline}</em></h2>
            <p>${PROJECT_INFO.description}</p>
            <div style=${{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              ${PROJECT_INFO.summaryBadges.map(
                (b) => html`
                  <span key=${b} style=${{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(222,192,120,0.35)", padding: "6px 12px", borderRadius: "999px", fontSize: "0.78rem", fontWeight: 600 }}>
                    ${b}
                  </span>
                `
              )}
            </div>
          </div>
          <div className="lot-stat-box">
            <div className="lot-stat-row">
              <span>Type A (22 Unit) • Lulus MBK ${HOUSE_TYPES.typeA.builtUpM2}</span>
              <strong className="mono">40' × 70'</strong>
            </div>
            <div style=${{ height: "1px", background: "rgba(222,192,120,0.28)" }}></div>
            <div className="lot-stat-row">
              <span>Type B (6 Unit) • Lulus MBK ${HOUSE_TYPES.typeB.builtUpM2}</span>
              <strong className="mono">54'–58' × 51'</strong>
            </div>
            <div style=${{ height: "1px", background: "rgba(222,192,120,0.28)" }}></div>
            <div className="lot-stat-row">
              <span>No. Permit Pelan Bangunan</span>
              <strong className="mono" style=${{ fontSize: "0.78rem" }}>${PROJECT_INFO.approvals.buildingPlanRef}</strong>
            </div>
          </div>
        </div>

        <!-- Architectural 6-Render Gallery Connected Directly to 3D Camera Angles -->
        <div id="gallery3d" style=${{ marginBottom: "42px" }}>
          <div className="section-header">
            <div>
              <div className="eyebrow">Galeri Render Arkitektur (6 Sudut Rasmi)</div>
              <h2 className="section-title">Visual Perspektif Type A & Type B</h2>
            </div>
            <div style=${{ fontSize: "0.84rem", color: "#66736c" }}>
              Pilih mana-mana sudut render untuk membuka model 3D pada perspektif tersebut
            </div>
          </div>

          <div className="renders-gallery-grid">
            ${[
              ...HOUSE_TYPES.typeA.renders.map((r) => ({ ...r, typeKey: "typeA", typeTitle: "TYPE A • 40' × 70'" })),
              ...HOUSE_TYPES.typeB.renders.map((r) => ({ ...r, typeKey: "typeB", typeTitle: "TYPE B • 54'–58' × 51'" }))
            ].map(
              (item) => html`
                <div key=${item.id} className="render-showcase-card">
                  <div className="render-showcase-media">
                    <img src=${item.src} alt=${`${item.typeTitle} - ${item.label}`} loading="lazy" />
                    <span className="render-type-badge">${item.typeTitle}</span>
                  </div>
                  <div className="render-showcase-footer">
                    <div>
                      <strong>${item.label}</strong>
                      <small>${item.typeKey === "typeA" ? "Anjung Flat Moden • Lulus 128.0 m²" : "Sayap Bertingkat • Lulus 113.7 m²"}</small>
                    </div>
                    <button
                      type="button"
                      className="render-3d-jump"
                      onClick=${() => openRenderIn3D(item.typeKey, item.camKey)}
                    >
                      Lihat 3D →
                    </button>
                  </div>
                </div>
              `
            )}
          </div>
        </div>

        <!-- Section 2: Interactive Floor Plans & CAD Elevations -->
        <div id="floorplans">
          <div className="section-header">
            <div>
              <div className="eyebrow">Pelan Lantai, Brosur ID & Lukisan Teknikal</div>
              <h2 className="section-title">${house.title}</h2>
            </div>
            <div className="tab-pills">
              <button
                className=${`tab-pill ${selectedType === "typeA" ? "active" : ""}`}
                onClick=${() => setSelectedType("typeA")}
              >
                Type A (40' × 70')
              </button>
              <button
                className=${`tab-pill ${selectedType === "typeB" ? "active" : ""}`}
                onClick=${() => setSelectedType("typeB")}
              >
                Type B (54'–58' × 51')
              </button>
            </div>
          </div>

          <div className="plans-grid">
            <div className="surface-card">
              <div className="tab-pills">
                <button
                  className=${`tab-pill ${planTab === "planColor" ? "active" : ""}`}
                  onClick=${() => setPlanTab("planColor")}
                >
                  Pelan Berwarna (Furnished)
                </button>
                <button
                  className=${`tab-pill ${planTab === "mbkPlan" ? "active" : ""}`}
                  onClick=${() => setPlanTab("mbkPlan")}
                >
                  Pelan Lulus MBK
                </button>
                <button
                  className=${`tab-pill ${planTab === "mbkElev" ? "active" : ""}`}
                  onClick=${() => setPlanTab("mbkElev")}
                >
                  Elevasi & Keratan MBK
                </button>
                <button
                  className=${`tab-pill ${planTab === "mbkGate" ? "active" : ""}`}
                  onClick=${() => setPlanTab("mbkGate")}
                >
                  Butiran Pagar & Kebuk Sampah
                </button>
                <button
                  className=${`tab-pill ${planTab === "planJpg" ? "active" : ""}`}
                  onClick=${() => setPlanTab("planJpg")}
                >
                  Pelan Pemasaran
                </button>
                <button
                  className=${`tab-pill ${planTab === "planMalay" ? "active" : ""}`}
                  onClick=${() => setPlanTab("planMalay")}
                >
                  Dimensi (Kaki)
                </button>
                <button
                  className=${`tab-pill ${planTab === "cadElev" ? "active" : ""}`}
                  onClick=${() => setPlanTab("cadElev")}
                >
                  Elevasi CAD 4 Sisi
                </button>
              </div>

              <div className="plan-frame">
                ${planTab === "planColor"
                  ? html`<img src=${house.planColorImg} alt=${`Pelan Lantai Berwarna Lengkap Perabot ${house.label}`} />`
                  : null}
                ${planTab === "mbkPlan"
                  ? html`<img src=${house.approvedPlanImg} alt=${`Pelan Lantai Lulus MBK ${house.label}`} />`
                  : null}
                ${planTab === "mbkElev"
                  ? html`<img src=${house.approvedElevImg} alt=${`Elevasi & Keratan Lulus MBK ${house.label}`} />`
                  : null}
                ${planTab === "mbkGate"
                  ? html`<img src=${house.gateDetailImg} alt="Butiran Rasmi Pagar Ayun 4m, Peti Surat & Kebuk Sampah" />`
                  : null}
                ${planTab === "planJpg"
                  ? html`<img src=${house.planJpg} alt=${`Pelan Lantai ${house.label}`} />`
                  : null}
                ${planTab === "planMalay"
                  ? html`<img src=${house.planMalay} alt=${`Pelan Kaki ${house.label}`} />`
                  : null}
                ${planTab === "cadElev"
                  ? html`<img src=${house.cadSvgFront} alt=${`Elevasi CAD ${house.label}`} />`
                  : null}
              </div>

              <div className="download-chips">
                ${FEATURE_FLAGS.enableBrochureDownload
                  ? html`<a className="dl-chip" href=${ACTIVE_BRAND.brochurePdfUrl || "/assets/KPH3_Interior_ShowUnit_Brochure.pdf"} target="_blank">Brosur Show-Unit ID & 5D (.PDF)</a>`
                  : null}
                ${FEATURE_FLAGS.enableFlyerDownload && ACTIVE_BRAND.flyerPdfUrl
                  ? html`<a className="dl-chip" href=${ACTIVE_BRAND.flyerPdfUrl} target="_blank">Risalah Pelancaran (.PDF)</a>`
                  : null}
                ${ACTIVE_BRAND.floorplanPdfUrl
                  ? html`<a className="dl-chip" href=${ACTIVE_BRAND.floorplanPdfUrl} target="_blank">Pelan Warna 2D (.PDF)</a>`
                  : null}
                ${FEATURE_FLAGS.enableCadDownloads
                  ? html`<${React.Fragment}>
                      <a className="dl-chip" href=${house.glbUrl} download>Model 3D (.GLB)</a>
                      <a className="dl-chip" href=${house.cadDxfPlan} download>Pelan CAD (.DXF)</a>
                      <a className="dl-chip" href=${house.cadDxfElev} download>Elevasi CAD (.DXF)</a>
                    <//>`
                  : null}
              </div>
            </div>

            <div className="surface-card" style=${{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <h3 style=${{ marginTop: 0, color: "#163c2b" }}>Ciri Utama ${house.label}</h3>
                <ul style=${{ paddingLeft: "18px", lineHeight: 1.75, color: "#3d4843", fontSize: "0.92rem" }}>
                  ${house.highlights.map((h) => html`<li key=${h}>${h}</li>`)}
                </ul>

                <div style=${{ marginTop: "18px", padding: "14px", borderRadius: "12px", background: "#f9f7f2", border: "1px solid #e5dfd2" }}>
                  <div style=${{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", color: "#296b4d", marginBottom: "8px" }}>
                    Ringkasan Ukuran & Ketinggian Rasmi (MBK)
                  </div>
                  <div style=${{ fontSize: "0.86rem", display: "grid", gap: "6px" }}>
                    <div><strong>Luas Lulus (Jadual MBK):</strong> <span className="mono">${house.builtUpM2} (${house.builtUpSqft})</span></div>
                    <div><strong>Tapak Binaan:</strong> <span className="mono">${house.buildingFootprint}</span></div>
                    <div><strong>Ketinggian Aras:</strong> <span className="mono">${house.roofHeights}</span></div>
                    <div><strong>Anjung Kereta:</strong> <span className="mono">${house.porchDepth}</span></div>
                    <div><strong>Anjakan Belakang:</strong> <span className="mono">${house.rearSetback}</span></div>
                  </div>
                </div>
              </div>

              <div style=${{ marginTop: "18px" }}>
                <img
                  src=${(house.renders[activeRenderIdx] || house.renders[0]).src}
                  alt=${`${house.title} - ${(house.renders[activeRenderIdx] || house.renders[0]).label}`}
                  style=${{ width: "100%", borderRadius: "12px", border: "1px solid #e5dfd2", aspectRatio: "16/9", objectFit: "cover" }}
                />
                <div className="mini-render-thumbs">
                  ${house.renders.map(
                    (rnd, idx) => html`
                      <button
                        key=${rnd.id}
                        type="button"
                        className=${`mini-render-btn ${activeRenderIdx === idx ? "active" : ""}`}
                        onClick=${() => setActiveRenderIdx(idx)}
                      >
                        <img src=${rnd.src} alt=${rnd.label} />
                        <span>${rnd.label}</span>
                      </button>
                    `
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Section 2B: Interactive Masterplan Availability & Financing Calculator -->
      ${FEATURE_FLAGS.enableMasterplan
        ? html`<section id="masterplan" className="content-band" style=${{ paddingTop: "10px", paddingBottom: "18px" }}>
        <div className="section-header">
          <div>
            <div className="eyebrow">${ACTIVE_BRAND.masterplanTitle || "Peta Interaktif Unit & Semakan Pembiayaan"}</div>
            <h2 className="section-title">${ACTIVE_BRAND.masterplanSubtitle || "Pilih Plot Lot & Kira Ansuran Pembiayaan"}</h2>
          </div>
          <div style=${{ fontSize: "0.82rem", color: "#66736c" }}>
            ${ACTIVE_BRAND.masterplanNote || "Klik mana-mana plot untuk terus lihat model 3D unit tersebut"}
          </div>
        </div>

        <div className="masterplan-grid" style=${FEATURE_FLAGS.enableLoanCalculator ? undefined : { gridTemplateColumns: "1fr" }}>
          <!-- Left: Real-Orientation 28-Lot Availability Board -->
          <div className="surface-card">
            <div className="lot-filter-bar">
              ${[
                { k: "all", label: `Semua (${MASTERPLAN_LOTS.length})` },
                { k: "available", label: `Tersedia (${MASTERPLAN_LOTS.filter((l) => l.status === "available").length})` },
                { k: "typeA", label: "Type A (22)" },
                { k: "typeB", label: "Type B (6)" },
                { k: "corner", label: "Lot Sudut / Tanah Luas" }
              ].map(
                (f) => html`
                  <button
                    key=${f.k}
                    type="button"
                    className=${`tab-pill ${lotFilter === f.k ? "active" : ""}`}
                    onClick=${() => setLotFilter(f.k)}
                  >
                    ${f.label}
                  </button>
                `
              )}
            </div>

            <div className="lot-legend">
              <span><span className="lot-legend-dot" style=${{ background: "#dff3e6", border: "1px solid #7cc097" }}></span>Tersedia</span>
              <span><span className="lot-legend-dot" style=${{ background: "#fff2cf", border: "1px solid #e2b44b" }}></span>Tempahan</span>
              <span><span className="lot-legend-dot" style=${{ background: "#e3e6e4", border: "1px solid #c2c8c5" }}></span>Terjual</span>
              <span><span className="lot-legend-dot" style=${{ background: "#fff", border: "2px solid #c7a14a" }}></span>Lot Hujung / Ekstra Tanah</span>
            </div>

            <div className="lot-board">
              ${(ACTIVE_BRAND.masterplanZones || [
                { key: "typeB", title: "Zon Type B" },
                { key: "road", title: "road" },
                { key: "typeANW", title: "Zon Type A (Baris 1)" },
                { key: "typeASE", title: "Zon Type A (Baris 2)" }
              ]).map((band) => {
                if (band.key === "road") {
                  return html`
                    <div key="road" className="road-spine-bar mono">
                      ${ACTIVE_BRAND.masterplanRoadLabel || "JALAN PREMIX DALAMAN 40' (12.192m)"}
                    </div>
                  `;
                }
                const rowLots = MASTERPLAN_LOTS.filter((l) => l.row === band.key);
                return html`
                  <div key=${band.key}>
                    <div className="lot-zone-label">${band.title}</div>
                    <div className="lot-row-flex">
                      ${groupPairs(rowLots).map(
                        (pair, idx) => html`
                          <div key=${`${band.key}-${idx}`} className="lot-pair">
                            ${pair.map((lot) => {
                              const matches =
                                lotFilter === "all" ||
                                (lotFilter === "available" && lot.status === "available") ||
                                (lotFilter === "typeA" && lot.typeId === "typeA") ||
                                (lotFilter === "typeB" && lot.typeId === "typeB") ||
                                (lotFilter === "corner" && lot.extraLand);
                              const isSel = selectedLot?.code === lot.code;
                              return html`
                                <button
                                  key=${lot.code}
                                  type="button"
                                  className=${`lot-tile ${lot.status} ${lot.extraLand ? "corner" : ""} ${isSel ? "selected" : ""}`}
                                  style=${{ opacity: matches ? 1 : 0.28 }}
                                  onClick=${() => handleSelectLot(lot)}
                                  title=${`${lot.code} (${lot.pt}) • ${lot.lotTag}`}
                                >
                                  <strong>${lot.code}</strong>
                                  <small>${lot.status === "available" ? "Ada" : lot.status === "reserved" ? "Hold" : "Sold"}</small>
                                </button>
                              `;
                            })}
                          </div>
                        `
                      )}
                    </div>
                  </div>
                `;
              })}
            </div>

            ${selectedLot
              ? html`
                  <div className="lot-detail-box">
                    <div>
                      <div style=${{ fontSize: "0.72rem", fontWeight: 800, color: "#296b4d", textTransform: "uppercase" }}>
                        Unit Pilihan: ${selectedLot.code} • <span className="mono">${selectedLot.pt}</span>
                      </div>
                      <strong style=${{ fontSize: "1rem", color: "#0d261b" }}>
                        ${selectedLot.typeId === "typeA" ? "Semi-D Type A (40' × 70' • 128.0 m²)" : "Semi-D Type B (54'–58' × 51' • 113.7 m²)"}
                      </strong>
                      <div style=${{ fontSize: "0.8rem", color: "#4f5c55", marginTop: "2px" }}>
                        ${selectedLot.lotTag} • Pegangan Kekal (Freehold)
                      </div>
                    </div>
                    <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button type="button" className="cta-btn" onClick=${() => handleInspectLotIn3D(selectedLot)}>
                        Lihat Unit dalam 3D →
                      </button>
                      <button type="button" className="dl-chip" style=${{ cursor: "pointer" }} onClick=${handleApplyQuoteToForm}>
                        Kunci Lot &amp; Quote
                      </button>
                    </div>
                  </div>
                `
              : null}
          </div>

          <!-- Right: Malaysian LPPSA / Bank / SJKP Calculator -->
          ${FEATURE_FLAGS.enableLoanCalculator ? html`<div className="loan-card">
            <div>
              <div style=${{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", color: "#dec078", textTransform: "uppercase", marginBottom: "4px" }}>
                Kalkulator Pembiayaan Malaysia
              </div>
              <h3 style=${{ margin: "0 0 10px", fontSize: "1.18rem" }}>Semak Ansuran LPPSA, Bank &amp; Skim SJKP</h3>

              <div className="loan-mode-tabs">
                ${Object.values(LOAN_PRESETS).map(
                  (lp) => html`
                    <button
                      key=${lp.id}
                      type="button"
                      className=${`loan-mode-btn ${loanMode === lp.id ? "active" : ""}`}
                      onClick=${() => setLoanMode(lp.id)}
                    >
                      ${lp.id === "lppsa" ? "LPPSA (4.0%)" : lp.id === "bank90" ? "Bank 90% (4.15%)" : "SJKP 100% (4.25%)"}
                    </button>
                  `
                )}
              </div>
              <p style=${{ fontSize: "0.73rem", color: "rgba(255,255,255,0.76)", margin: "7px 0 12px", lineHeight: 1.4 }}>
                ${loanSummary.preset.note}
              </p>

              <div className="loan-field-grid">
                <div className="loan-field">
                  <label>Harga Rujukan Lot (RM — Boleh Laras)</label>
                  <input
                    type="number"
                    min="200000"
                    max="900000"
                    step="5000"
                    value=${basePrice}
                    onChange=${(e) => {
                      setCustomPriceEdited(true);
                      setBasePrice(Math.max(100000, Number(e.target.value) || 0));
                    }}
                  />
                  <input
                    type="range"
                    min="280000"
                    max="600000"
                    step="5000"
                    value=${Math.min(600000, Math.max(280000, basePrice))}
                    onChange=${(e) => {
                      setCustomPriceEdited(true);
                      setBasePrice(Number(e.target.value));
                    }}
                  />
                </div>

                <div className="loan-field">
                  <label>Gaji Bersih Bulanan Pemohon (RM)</label>
                  <input
                    type="number"
                    min="1800"
                    max="30000"
                    step="200"
                    value=${netSalary}
                    onChange=${(e) => setNetSalary(Math.max(1000, Number(e.target.value) || 0))}
                  />
                  <input
                    type="range"
                    min="2500"
                    max="12000"
                    step="200"
                    value=${Math.min(12000, Math.max(2500, netSalary))}
                    onChange=${(e) => setNetSalary(Number(e.target.value))}
                  />
                </div>

                <div className="loan-field">
                  <label>Tempoh Pinjaman</label>
                  <select value=${loanYears} onChange=${(e) => setLoanYears(Number(e.target.value))}>
                    <option value="25">25 Tahun</option>
                    <option value="30">30 Tahun</option>
                    <option value="35">35 Tahun (Maksimum)</option>
                  </select>
                </div>

                <div className="loan-field">
                  <label>Pakej ID 5D (${activeSpecTier.label})</label>
                  <select
                    value=${activeSpecTier.id}
                    onChange=${(e) => {
                      const tier = FITOUT_SPEC_TIERS.find((t) => t.id === e.target.value);
                      if (tier) handleSelectSpecTier(tier);
                    }}
                  >
                    ${FITOUT_SPEC_TIERS.map(
                      (t) => html`<option key=${t.id} value=${t.id}>${t.label} — ${t.badge}</option>`
                    )}
                    ${activeSpecTier.id === "custom" ? html`<option value="custom">Kustom (${boqSummary.totalFormatted})</option>` : null}
                  </select>
                </div>
              </div>

              <div style=${{ display: "flex", gap: "14px", flexWrap: "wrap", marginTop: "10px", fontSize: "0.74rem", color: "#f3e4bc" }}>
                <label style=${{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                  <input type="checkbox" checked=${bumiDiscount} onChange=${(e) => setBumiDiscount(e.target.checked)} />
                  Diskaun Lot Bumi (7%)
                </label>
                <label style=${{ display: "inline-flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                  <input type="checkbox" checked=${includeIdInLoan} onChange=${(e) => setIncludeIdInLoan(e.target.checked)} />
                  Gabung Pakej 5D (${boqSummary.totalFormatted}) dalam kiraan
                </label>
              </div>
            </div>

            <div className="loan-result-box">
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "10px", flexWrap: "wrap" }}>
                <div>
                  <div style=${{ fontSize: "0.72rem", color: "#f3e4bc" }}>Anggaran Ansuran Bulanan</div>
                  <div className="loan-monthly-big mono">${formatRM(loanSummary.monthlyCombinedRM)} <small style=${{ fontSize: "0.76rem", fontWeight: 500 }}>/bln</small></div>
                </div>
                <div style=${{ textAlign: "right", fontSize: "0.74rem" }}>
                  <div>Harga Bersih: <strong className="mono">${formatRM(loanSummary.netHousePrice)}</strong></div>
                  <div>Deposit: <strong className="mono">${formatRM(loanSummary.depositRM)}</strong></div>
                </div>
              </div>

              <div className="dsr-bar">
                <div className=${`dsr-fill ${loanSummary.dsrStatus.cls}`} style=${{ width: `${Math.min(100, loanSummary.dsrPct)}%` }}></div>
              </div>
              <div style=${{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem" }}>
                <span>Nisbah Ansuran / Gaji (DSR): <strong className="mono">${loanSummary.dsrPct}%</strong></span>
                <span style=${{ fontWeight: 700, color: "#f3e4bc" }}>${loanSummary.dsrStatus.label}</span>
              </div>
            </div>

            <div style=${{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button type="button" className="cta-btn" style=${{ justifyContent: "center" }} onClick=${handleApplyQuoteToForm}>
                Hantar Kelayakan ke Borang
              </button>
              <a className="boq-action-btn wa" href=${whatsappQuoteHref} target="_blank" rel="noreferrer" style=${{ padding: "9px 12px" }}>
                WhatsApp Kiraan →
              </a>
            </div>
          </div>` : null}
        </div>
      </section>` : null}

      <!-- Section 3: Site Plan, Location & Specifications -->
      <section id="siteplan" className="content-band" style=${{ paddingTop: "10px" }}>
        <div className="section-header">
          <div>
            <div className="eyebrow">Akses Mudah &amp; Kemudahan Sekitar • Everything Within 5–8 Minutes</div>
            <h2 className="section-title">Lokasi Tenang Dengan Akses Pantas Sekolah, Kedai &amp; Hospital</h2>
          </div>
          <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="cta-btn"
              onClick=${() => {
                handleAerialToggle(true);
                document.getElementById("viewer3d")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Teroka Panorama Udara 360° →
            </button>
            <a
              className="dl-chip"
              target="_blank"
              rel="noreferrer"
              href=${`https://www.google.com/maps?q=${PROJECT_INFO.gpsCoords.lat},${PROJECT_INFO.gpsCoords.lng}`}
            >
              Buka Google Maps (GPS: ${PROJECT_INFO.gps})
            </a>
          </div>
        </div>

        <div className="two-col" style=${{ marginBottom: "42px" }}>
          <div className="surface-card">
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", flexWrap: "wrap", marginBottom: "8px" }}>
              <div>
                <h3 style=${{ margin: 0, color: "#163c2b" }}>Pelan Tapak & Infrastruktur Lulus MBK</h3>
                <p style=${{ fontSize: "0.84rem", color: "#66736c", margin: "4px 0 0" }}>
                  Lot PT 156924 – Lot PT 156951 • No. Lulus Infra: ${PROJECT_INFO.approvals.infraPlanRef}
                </p>
              </div>
              <div className="tab-pills" style=${{ marginBottom: 0 }}>
                <button
                  className=${`tab-pill ${siteTab === "sitePlan" ? "active" : ""}`}
                  onClick=${() => setSiteTab("sitePlan")}
                >
                  Pelan Tapak Lot
                </button>
                <button
                  className=${`tab-pill ${siteTab === "infraPlan" ? "active" : ""}`}
                  onClick=${() => setSiteTab("infraPlan")}
                >
                  Pelan Infra Jalan & Saliran
                </button>
              </div>
            </div>
            <div className="plan-frame">
              ${siteTab === "sitePlan"
                ? html`<img src="/assets/site-plan.png" alt="Pelan Tapak Taman Kampung Padang Hills 3" />`
                : html`<img src="/assets/approvals/mbk-infra-plan.jpg" alt="Pelan Infrastruktur Diluluskan MBK (Jalan 40' & Saliran)" />`}
            </div>
            <div className="download-chips">
              <a className="dl-chip" href="/cad/site_plan.svg" target="_blank">Lihat Vektor Pelan Tapak (.SVG)</a>
              <a className="dl-chip" href="/cad/site_plan.dxf" download>Muat Turun Pelan Tapak (.DXF)</a>
            </div>
          </div>

          <div className="surface-card">
            <h3 style=${{ marginTop: 0, color: "#163c2b" }}>Peta Lokasi & Kemudahan Berhampiran</h3>
            <div className="plan-frame" style=${{ marginBottom: "16px" }}>
              <img src="/assets/location-map.png" alt="Peta Lokasi Taman Kampung Padang Hills 3" />
            </div>
            <div>
              ${PROJECT_INFO.amenities.map(
                (am) => html`
                  <div key=${am.name} className="amenity-row">
                    <span className="amenity-dist">${am.dist}</span>
                    <span style=${{ fontSize: "0.86rem", fontWeight: 600 }}>
                      ${am.cat ? html`<small style=${{ color: "#296b4d", fontWeight: 800, marginRight: "6px" }}>[${am.cat}]</small>` : null}${am.name}
                    </span>
                  </div>
                `
              )}
            </div>
          </div>
        </div>

        <div id="specs" className="surface-card">
          <div className="eyebrow">Spesifikasi Binaan & Kelulusan Rasmi MBK</div>
          <h2 className="section-title" style=${{ marginBottom: "16px" }}>
            Rumah Berkembar Setingkat Type A & B
          </h2>
          <table className="spec-table">
            <tbody>
              ${PROJECT_INFO.specs.map(
                (row) => html`
                  <tr key=${row.key}>
                    <th>${row.key}</th>
                    <td>${row.val}</td>
                  </tr>
                `
              )}
            </tbody>
          </table>

          <div className="approval-meta-grid">
            <div className="approval-card">
              <div className="approval-badge">LULUS PELAN BANGUNAN (${PROJECT_INFO.approvals.buildingPlanDate})</div>
              <h4>Rujukan: <span className="mono">${PROJECT_INFO.approvals.buildingPlanRef}</span></h4>
              <p>Diluluskan oleh ${PROJECT_INFO.approvals.authority} (${PROJECT_INFO.approvals.buildingDrawings}).</p>
              <p><strong>Arkitek:</strong> ${PROJECT_INFO.approvals.architect}</p>
            </div>
            <div className="approval-card">
              <div className="approval-badge">LULUS PELAN INFRASTRUKTUR (${PROJECT_INFO.approvals.infraPlanDate})</div>
              <h4>Rujukan: <span className="mono">${PROJECT_INFO.approvals.infraPlanRef}</span></h4>
              <p>Kerja Jalan, Perparitan & Kerja Tanah (${PROJECT_INFO.approvals.infraDrawings}).</p>
              <p><strong>Jurutera C&S:</strong> ${PROJECT_INFO.approvals.engineer}</p>
            </div>
          </div>

          <div className="two-col" style=${{ marginTop: "22px" }}>
            <div className="schedule-box">
              <h4>Jadual Tingkap & Pintu Rasmi MBK</h4>
              <div className="schedule-list">
                ${[...PROJECT_INFO.windowSchedule, ...PROJECT_INFO.doorSchedule].map(
                  (item) => html`
                    <div key=${item.code} className="schedule-row">
                      <span className="sched-code mono">${item.code}</span>
                      <span className="sched-desc">${item.desc}</span>
                      <span className="sched-size mono">${item.size}</span>
                    </div>
                  `
                )}
              </div>
            </div>
            <div className="schedule-box">
              <h4>Butiran Kerja Infrastruktur, Saliran & BOMBA</h4>
              <ul className="infra-list">
                ${PROJECT_INFO.infraHighlights.map((item) => html`<li key=${item}>${item}</li>`)}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- Section 4: Contact & Client Booking Footer -->
      <footer id="contact" className="footer-band">
        <div className="footer-inner">
          <div>
            <div style=${{ color: "#dec078", fontWeight: 800, fontSize: "0.75rem", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: "8px" }}>
              Pemaju Perumahan Berdaftar
            </div>
            <h2 style=${{ margin: "0 0 6px", fontSize: "1.9rem" }}>${PROJECT_INFO.developer}</h2>
            <div className="mono" style=${{ color: "#f3e4bc", fontSize: "0.85rem", marginBottom: "14px" }}>
              No. Pendaftaran Syarikat: ${PROJECT_INFO.regNo}
            </div>
            <p style=${{ color: "rgba(255,255,255,0.8)", lineHeight: 1.6, margin: "0 0 18px" }}>
              ${PROJECT_INFO.location}
            </p>
            <div style=${{ fontWeight: 700, fontSize: "0.9rem", color: "#f3e4bc" }}>
              Sebarang Pertanyaan & Tempahan Sila Hubungi:
            </div>
            <div className="contact-grid">
              ${PROJECT_INFO.contacts.map(
                (c) => html`
                  <a key=${c.phone} className="contact-card" href=${c.wa} target="_blank" rel="noreferrer">
                    <strong>${c.phone}</strong>
                    <span style=${{ fontSize: "0.75rem", opacity: 0.8 }}>Klik untuk WhatsApp terus →</span>
                  </a>
                `
              )}
            </div>
          </div>

          <form className="inquiry-form" onSubmit=${handleInquirySubmit}>
            <h3 style=${{ margin: "0 0 4px", color: "#dec078" }}>Tempah Lawatan Tapak / Hantar Sebut Harga 5D</h3>
            <p style=${{ margin: "0 0 6px", fontSize: "0.8rem", color: "rgba(255,255,255,0.75)" }}>
              Konfigurasi ID anda (${activeTheme.label} • ${boqSummary.totalFormatted}) akan dilampirkan terus bersama pertanyaan ini.
            </p>
            <div className="form-row">
              <input
                type="text"
                placeholder="Nama Penuh"
                required
                value=${formState.name}
                onChange=${(e) => setFormState({ ...formState, name: e.target.value })}
              />
              <input
                type="tel"
                placeholder="No. Telefon / WhatsApp"
                required
                value=${formState.phone}
                onChange=${(e) => setFormState({ ...formState, phone: e.target.value })}
              />
            </div>
            <select
              value=${formState.unitType}
              onChange=${(e) => setFormState({ ...formState, unitType: e.target.value })}
            >
              <option value="Type A (40' x 70')">Rumah Berkembar Type A (40' × 70' — 22 Unit)</option>
              <option value="Type B (54'-58' x 51')">Rumah Berkembar Type B (54'–58' × 51' — 6 Unit)</option>
            </select>
            <textarea
              rows="4"
              placeholder="Soalan, cadangan tarikh lawatan atau konfigurasi 5D pilihan anda…"
              value=${formState.message}
              onChange=${(e) => setFormState({ ...formState, message: e.target.value })}
            ></textarea>
            <div style=${{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <button type="submit" className="cta-btn" style=${{ justifyContent: "center" }}>
                ${submitStatus?.busy ? "Menghantar…" : "Hantar Pertanyaan"}
              </button>
              <a className="boq-action-btn wa" href=${whatsappQuoteHref} target="_blank" rel="noreferrer" style=${{ padding: "9px 12px" }}>
                WhatsApp Quote 5D →
              </a>
            </div>
            ${submitStatus?.message
              ? html`<div style=${{ fontSize: "0.8rem", color: "#a6f0c6", marginTop: "4px" }}>${submitStatus.message}</div>`
              : null}
          </form>
        </div>
      </footer>

      ${showQrModal
        ? html`
            <div className="qr-modal-backdrop" onClick=${() => setShowQrModal(false)}>
              <div className="qr-modal-card" onClick=${(e) => e.stopPropagation()}>
                <div className="eyebrow" style=${{ marginBottom: "4px" }}>Bawa Pulang Paparan 3D</div>
                <h3 style=${{ margin: "0 0 6px", color: "var(--emerald-900)" }}>${PROJECT_INFO.title}</h3>
                <p style=${{ margin: 0, fontSize: "0.8rem", color: "#55635c" }}>
                  Imbas kod QR ini untuk membuka konfigurasi <strong>${house.label} • ${activeTheme.label}</strong> terus di telefon pintar anda:
                </p>
                <div className="qr-svg-wrap" dangerouslySetInnerHTML=${{ __html: qrSvgHtml }}></div>
                <div className="mono" style=${{ fontSize: "0.68rem", color: "#4f5c55", wordBreak: "break-all", marginBottom: "14px" }}>
                  ${qrTargetUrl}
                </div>
                <div style=${{ display: "flex", gap: "8px", justifyContent: "center" }}>
                  <a className="boq-action-btn wa" href=${whatsappQuoteHref} target="_blank" rel="noreferrer">
                    WhatsApp Sebut Harga →
                  </a>
                  <button type="button" className="dl-chip" style=${{ cursor: "pointer" }} onClick=${() => setShowQrModal(false)}>
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          `
        : null}
    </div>
  `;
}

createRoot(document.getElementById("root")).render(html`<${App} />`);
