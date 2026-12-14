import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import htm from "htm";
import {
  PROJECT_INFO,
  HOUSE_TYPES,
  ROOM_THEMES,
  FITOUT_PACKAGES_5D,
  WALK_WAYPOINTS,
  AERIAL_360_DATA
} from "./projectData.js";
import { HouseViewer3D } from "./viewer3d.js";

const html = htm.bind(React.createElement);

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
  const light = ["pagi", "siang", "senja"].includes(sp.get("light")) ? sp.get("light") : "pagi";
  const hud = sp.get("hud") !== "0";
  return { t, v, th, light, hud };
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

  // Compute live 5D BoQ selection & totals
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
    const monthlyAddOnRM = Math.round(totalRM * 0.00449); // ~4.15% / 35 yrs illustrative financing factor
    return { selectedItems, totalRM, totalFormatted, monthlyAddOnRM };
  }, [pkgState, selectedType]);

  const activeTheme = ROOM_THEMES[themeId] || ROOM_THEMES.tropika;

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
    const a = document.createElement("a");
    a.href = url;
    a.download = aerialMode ? "KPH3_Aerial360_View.png" : `KPH3_${house.id}_${themeId}_3D.png`;
    a.click();
  };

  const buildQuoteText = () => {
    const unitLabel = selectedType === "typeA" ? "Type A (40' x 70')" : "Type B (54'-58' x 51')";
    const lines = boqSummary.selectedItems.map((it) => `• ${it.label} (${it.qty}): ${formatRM(it.price)}`);
    return [
      `Sebut Harga 5D KPH3 — ${unitLabel}`,
      `Tema Pilihan: ${activeTheme.label}`,
      lines.length ? lines.join("\n") : "• Unit Standard Pemaju (Tiada pakej ID tambahan)",
      `Jumlah Pakej 5D: ${boqSummary.totalFormatted} (Anggaran +${formatRM(boqSummary.monthlyAddOnRM)}/bln)`
    ].join("\n");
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

  const whatsappQuoteHref = `https://wa.me/601111338185?text=${encodeURIComponent(buildQuoteText())}`;

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    setSubmitStatus({ busy: true });
    try {
      const payload = {
        ...formState,
        theme: themeId,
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
    <div className=${!init.current.hud ? "hud-hidden" : ""}>
      <!-- Top Navigation Bar -->
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-badge">CERIA HOME</div>
            <div className="brand-titles">
              <h1>${PROJECT_INFO.title}</h1>
              <span>${PROJECT_INFO.subtitle} • Kuantan, Pahang</span>
            </div>
          </div>

          <nav className="nav-links">
            <a className="nav-link" href="#viewer3d" onClick=${() => handleAerialToggle(false)}>Paparan 3D</a>
            <a
              className="nav-link"
              href="#viewer3d"
              onClick=${() => {
                handleAerialToggle(true);
              }}
            >
              360° Udara
            </a>
            <a className="nav-link" href="#gallery3d">Galeri Render</a>
            <a className="nav-link" href="#floorplans">Pelan & Brosur</a>
            <a className="nav-link" href="#specs">Spesifikasi</a>
            <a className="cta-btn" href="#contact">Hubungi Kami</a>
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
                  <button
                    className=${`hud-btn ${walkMode ? "active" : ""}`}
                    onClick=${() => handleWalkToggle()}
                    title="Masuk mod berjalan aras mata manusia (WASD / Anak Panah / Joystick Mobile)"
                  >
                    ${walkMode ? "Keluar Walk" : "Jalan Kaki (FPS)"}
                  </button>
                  <button
                    className=${`hud-btn ${aerialMode ? "active" : ""}`}
                    onClick=${() => handleAerialToggle()}
                    title="Teroka panorama udara 360° tapak Lot 1185 & kemudahan sekitar"
                  >
                    360° Udara
                  </button>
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
                      <button
                        className=${`hud-btn danger ${measureMode ? "active" : ""}`}
                        onClick=${handleMeasureToggle}
                      >
                        Ukur 3D
                      </button>
                    </div>`
                  : null}
              </div>

              <div className="hud-cluster">
                ${!aerialMode
                  ? html`<div className="glass-bar">
                      ${[
                        { k: "pagi", label: "Pagi" },
                        { k: "siang", label: "Siang" },
                        { k: "senja", label: "Senja" }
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
                  ${!aerialMode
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
              <button
                className=${`inspector-tab ${sidebarTab === "config5d" ? "active" : ""}`}
                onClick=${() => setSidebarTab("config5d")}
              >
                Tema & 5D
              </button>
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

                      <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <h3 className="panel-heading" style=${{ margin: 0 }}>2. Pakej 5D BoQ (${house.label})</h3>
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
                          <span>Jumlah Anggaran Pakej ID (5D)</span>
                          <strong className="mono">${boqSummary.totalFormatted}</strong>
                        </div>
                        <div style=${{ fontSize: "0.69rem", color: "rgba(255,255,255,0.72)" }}>
                          Anggaran tambahan pinjaman ~${formatRM(boqSummary.monthlyAddOnRM)} / bulan (35 thn @ ~4.15%)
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
              Hakmilik Kekal (Freehold) • 4 Bilik Tidur • 2 Bilik Air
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
                <a className="dl-chip" href="/assets/KPH3_Interior_ShowUnit_Brochure.pdf" target="_blank">Brosur Show-Unit ID & 5D (.PDF)</a>
                <a className="dl-chip" href=${house.glbUrl} download>Model 3D (.GLB)</a>
                <a className="dl-chip" href=${house.cadDxfPlan} download>Pelan CAD (.DXF)</a>
                <a className="dl-chip" href=${house.cadDxfElev} download>Elevasi CAD (.DXF)</a>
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

      <!-- Section 3: Site Plan, Location & Specifications -->
      <section id="siteplan" className="content-band" style=${{ paddingTop: "10px" }}>
        <div className="section-header">
          <div>
            <div className="eyebrow">Pelan Tapak & Kemudahan Berdekatan</div>
            <h2 className="section-title">Lokasi Strategik di Jalan Kuantan – Sungai Lembing</h2>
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
                    <span style=${{ fontSize: "0.86rem", fontWeight: 600 }}>${am.name}</span>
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
    </div>
  `;
}

createRoot(document.getElementById("root")).render(html`<${App} />`);
