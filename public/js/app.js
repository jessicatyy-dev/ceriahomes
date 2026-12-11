import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import htm from "htm";
import { PROJECT_INFO, HOUSE_TYPES } from "./projectData.js";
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
  return { t, v };
}

function App() {
  const init = useRef(getInitialParams());
  const [selectedType, setSelectedType] = useState(init.current.t);
  const house = HOUSE_TYPES[selectedType];

  const viewportRef = useRef(null);
  const viewerRef = useRef(null);
  const pinsLayerRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [activeCam, setActiveCam] = useState(init.current.v);
  const [lighting, setLighting] = useState("pagi");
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
  const pendingCamRef = useRef(null);
  const [layers, setLayers] = useState(() =>
    Object.fromEntries(DEFAULT_LAYERS.map((l) => [l.key, l.defaultOn]))
  );

  // Inquiry form state
  const [formState, setFormState] = useState({ name: "", phone: "", unitType: "Type A (40' x 70')", message: "" });
  const [submitStatus, setSubmitStatus] = useState(null);

  // Update room pins directly via DOM refs to avoid 60fps React re-renders
  const pinElsRef = useRef({});

  useEffect(() => {
    if (!viewportRef.current) return;
    const viewer = new HouseViewer3D(viewportRef.current, {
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
      }
    });
    viewerRef.current = viewer;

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
    const targetCamKey = requestedCam && house.cameras[requestedCam]
      ? requestedCam
      : (isInitialLoad && house.cameras[init.current.v] ? init.current.v : "hero");
    const camCfg = house.cameras[targetCamKey];
    const openRoofNow = !!camCfg.liftRoof;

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
    v.loadModel(house.glbUrl, camCfg, house.rooms, house.id).catch(() => {});
  }, [selectedType]);

  useEffect(() => {
    viewerRef.current?.setWarmLights(warmLights);
  }, [warmLights]);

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

  const handleTourToggle = () => {
    const v = viewerRef.current;
    if (!v) return;
    if (tourStep) {
      v.stopTour();
      setTourStep(null);
    } else {
      handleBuyerMode("inspirasi");
      v.startTour(house.tourStops, (step) => setTourStep(step));
    }
  };

  // Keep lighting synchronized
  useEffect(() => {
    viewerRef.current?.setLighting(lighting);
  }, [lighting]);

  // Keep layers synchronized
  useEffect(() => {
    viewerRef.current?.setLayerVisibilityMap(layers);
  }, [layers]);

  // Handle roof lift slider & dollhouse mode
  const handleRoofToggle = (openRoof) => {
    setRoofOpen(openRoof);
    setShowPins(openRoof);
    if (openRoof) {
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
    setSelectedRoom(room.id);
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
    setMeasureMode(next);
    viewerRef.current?.setMeasureMode(next);
  };

  const handleSnapshot = () => {
    if (!viewerRef.current) return;
    const url = viewerRef.current.captureScreenshotDataUrl();
    const a = document.createElement("a");
    a.href = url;
    a.download = `KPH3_${house.id}_3D_View.png`;
    a.click();
  };

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    setSubmitStatus({ busy: true });
    try {
      const resp = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState)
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
    <div>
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
            <a className="nav-link" href="#viewer3d">Paparan 3D</a>
            <a className="nav-link" href="#gallery3d">Galeri Render</a>
            <a className="nav-link" href="#floorplans">Pelan & Elevasi</a>
            <a className="nav-link" href="#siteplan">Pelan Tapak & Lokasi</a>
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
            ${showPins && !measureMode
              ? html`<div ref=${pinsLayerRef} className="room-pins-layer">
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

            <!-- Top Floating HUD Controls -->
            <div className="hud-top-bar">
              <div className="hud-cluster">
                <div className="type-switcher">
                  <button
                    className=${`type-pill ${selectedType === "typeA" ? "active" : ""}`}
                    onClick=${() => setSelectedType("typeA")}
                  >
                    <span>TYPE A • 40' × 70'</span>
                    <small>22 Unit Semi-D</small>
                  </button>
                  <button
                    className=${`type-pill ${selectedType === "typeB" ? "active" : ""}`}
                    onClick=${() => setSelectedType("typeB")}
                  >
                    <span>TYPE B • 54'–58' × 51'</span>
                    <small>6 Unit Ekstra Lebar</small>
                  </button>
                </div>

                <div className="glass-bar">
                  <button
                    className=${`hud-btn ${buyerMode === "inspirasi" ? "active" : ""}`}
                    onClick=${() => handleBuyerMode("inspirasi")}
                    title="Lihat Show-Unit lengkap perabot, langsir, lukisan, lampu, TV & manusia"
                  >
                    Inspirasi ID (Show-Unit)
                  </button>
                  <button
                    className=${`hud-btn ${buyerMode === "asal" ? "active" : ""}`}
                    onClick=${() => handleBuyerMode("asal")}
                    title="Lihat unit standard serahan pemaju tanpa perabot tambahan"
                  >
                    Unit Asal
                  </button>
                  <button
                    className=${`hud-btn ${tourStep ? "active" : ""}`}
                    onClick=${handleTourToggle}
                    title="Mulakan lawatan kamera automatik ke setiap bilik utama"
                  >
                    ${tourStep ? "Henti Lawatan" : "Lawatan Auto"}
                  </button>
                </div>

                <div className="glass-bar">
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
                    title="Lihat satu unit berasingan atau pasangan Semi-D penuh"
                  >
                    ${singleUnit ? "Mod Seunit" : "Berkembar"}
                  </button>
                  <button
                    className=${`hud-btn ${warmLights ? "active" : ""}`}
                    onClick=${() => setWarmLights(!warmLights)}
                    title="Pasang atau padam lampu dalaman hangat 2700K"
                  >
                    Lampu
                  </button>
                  <button
                    className=${`hud-btn danger ${measureMode ? "active" : ""}`}
                    onClick=${handleMeasureToggle}
                    title="Klik 2 titik pada model 3D untuk ukur jarak sebenar"
                  >
                    Ukur 3D
                  </button>
                </div>
              </div>

              <div className="hud-cluster">
                <div className="glass-bar">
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
                </div>

                <div className="glass-bar">
                  <button
                    className=${`hud-btn ${showPins ? "active" : ""}`}
                    onClick=${() => setShowPins(!showPins)}
                  >
                    Label Bilik
                  </button>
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

            ${tourStep
              ? html`
                  <div className="tour-banner">
                    <span>✨ <strong>${tourStep.title}</strong></span>
                    <button className="hud-btn" onClick=${handleTourToggle}>Tamat</button>
                  </div>
                `
              : null}

            <!-- Measurement Result Pill -->
            ${measureMode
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
                ${Object.entries(house.cameras).map(
                  ([key, cam]) => html`
                    <button
                      key=${key}
                      className=${`hud-btn ${activeCam === key && !selectedRoom ? "active" : ""}`}
                      onClick=${() => handleCameraPreset(key)}
                    >
                      ${cam.label}
                    </button>
                  `
                )}
              </div>
              <div className="hint-badge">
                Seret untuk putar • Tatal untuk zum • Klik kanan untuk geser
              </div>
            </div>

            <!-- Loading / Offline Fallback -->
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

          <!-- Right Architectural Inspector Sidebar -->
          <aside className="inspector-sidebar">
            <div className="inspector-tabs">
              <button
                className=${`inspector-tab ${sidebarTab === "rooms" ? "active" : ""}`}
                onClick=${() => setSidebarTab("rooms")}
              >
                Bilik & Saiz
              </button>
              <button
                className=${`inspector-tab ${sidebarTab === "layers" ? "active" : ""}`}
                onClick=${() => setSidebarTab("layers")}
              >
                Lapisan CAD
              </button>
              <button
                className=${`inspector-tab ${sidebarTab === "poster" ? "active" : ""}`}
                onClick=${() => setSidebarTab("poster")}
              >
                Galeri Render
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

                      ${buyerMode === "inspirasi" && house.fitoutEstimate
                        ? html`
                            <div className="fitout-5d-card">
                              <div className="fitout-5d-head">
                                <span>Anggaran Pakej ID Show-Unit (5D)</span>
                                <strong className="mono">${house.fitoutEstimate.totalRM}</strong>
                              </div>
                              <div className="fitout-5d-rows">
                                ${house.fitoutEstimate.items.map(
                                  (it) => html`
                                    <div key=${it.label} className="fitout-5d-row">
                                      <span>${it.label}</span>
                                      <strong className="mono">${it.price}</strong>
                                    </div>
                                  `
                                )}
                              </div>
                            </div>
                          `
                        : null}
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
              <div className="eyebrow">Pelan Lantai & Lukisan Teknikal</div>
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
                <a className="dl-chip" href=${house.glbUrl} download>Muat Turun Model 3D (.GLB)</a>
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
            <a
              className="cta-btn"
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
            <h3 style=${{ margin: "0 0 4px", color: "#dec078" }}>Tempah Lawatan Tapak / Semak Kelayakan</h3>
            <p style=${{ margin: "0 0 6px", fontSize: "0.8rem", color: "rgba(255,255,255,0.75)" }}>
              Tinggalkan maklumat anda untuk menerima brosur lengkap dan pelan unit terkini.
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
              rows="3"
              placeholder="Soalan atau tarikh cadangan lawatan…"
              value=${formState.message}
              onChange=${(e) => setFormState({ ...formState, message: e.target.value })}
            ></textarea>
            <button type="submit" className="cta-btn" style=${{ justifyContent: "center" }}>
              ${submitStatus?.busy ? "Menghantar…" : "Hantar Pertanyaan"}
            </button>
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
