import React from "react";
import htm from "htm";

const html = htm.bind(React.createElement);

/**
 * Piecewise non-linear radial scale (viewBox 560x560, center 280,280)
 * so both near (<1km) and outer (6-10km) landmarks remain spaced cleanly.
 */
function kmToRadarRadius(distKm = 0) {
  const d = Math.max(0, Number(distKm) || 0);
  if (d <= 0.01) return 0;
  if (d <= 1.0) return 22 + (d / 1.0) * 52;       // 0..1 km -> 22..74
  if (d <= 3.0) return 74 + ((d - 1.0) / 2.0) * 46; // 1..3 km -> 74..120
  if (d <= 6.5) return 120 + ((d - 3.0) / 3.5) * 48; // 3..6.5 km -> 120..168
  return Math.min(206, 168 + ((d - 6.5) / 3.5) * 38); // 6.5..10 km -> 168..206
}

/**
 * Computes non-overlapping 2D radar coordinates for filtered hotspots.
 */
function computeRadarPositions(spots, cx = 280, cy = 280) {
  const placed = [];
  return spots.map((spot) => {
    const rawR = kmToRadarRadius(spot.distKm ?? parseFloat(spot.dist) ?? 0);
    const baseAz = (spot.azimuthDeg || 0) * (Math.PI / 180);
    let x = cx + rawR * Math.sin(baseAz);
    let y = cy - rawR * Math.cos(baseAz);

    if (rawR > 0) {
      for (let step = 0; step < 8; step++) {
        const hit = placed.find((p) => Math.hypot(p.x - x, p.y - y) < 18);
        if (!hit) break;
        const sign = step % 2 === 0 ? 1 : -1;
        const azShift = baseAz + sign * ((Math.floor(step / 2) + 1) * 0.085);
        const rShift = Math.max(20, Math.min(208, rawR + (step % 3 - 1) * 10));
        x = cx + rShift * Math.sin(azShift);
        y = cy - rShift * Math.cos(azShift);
      }
    }
    placed.push({ x, y });
    return { spot, x, y };
  });
}

export function CategoryFilterBar({ categories, allHotspots, activeCat, onSelect }) {
  return html`
    <div className="aerial-filter-bar" role="tablist" aria-label="Tapis kategori mercu tanda sekitar">
      ${categories.map((cat) => {
        const count =
          cat.id === "semua"
            ? allHotspots.length
            : allHotspots.filter((s) => s.cat === cat.id).length;
        return html`
          <button
            key=${cat.id}
            type="button"
            className=${`aerial-cat-btn ${activeCat === cat.id ? "active" : ""}`}
            onClick=${() => onSelect(cat.id)}
          >
            <span className="aerial-cat-dot" style=${{ background: cat.color }}></span>
            <span>${cat.label}</span>
            <small>${count}</small>
          </button>
        `;
      })}
    </div>
  `;
}

export function RadarMap10Km({
  spots,
  catMeta,
  selectedSpot,
  onSelectSpot,
  compact = false
}) {
  const cx = 280;
  const cy = 280;
  const nodes = computeRadarPositions(spots, cx, cy);
  const selectedNode = nodes.find((n) => n.spot.id === selectedSpot?.id);

  const rings = [
    { r: 74, label: "1 km" },
    { r: 120, label: "3 km" },
    { r: 168, label: "6 km" },
    { r: 206, label: "10 km" }
  ];

  const corridors = [
    { az: -30, r: 210, color: "#facc15", dash: "6 5", label: "LPT1" },
    { az: 71, r: 210, color: "#38bdf8", dash: "4 4", label: "ECRL" },
    { az: -153, r: 210, color: "#93c5fd", dash: "5 5", label: "LTSAS" },
    { az: 96, r: 205, color: "#cbd5e1", dash: "", label: "Kg. Padang" }
  ];

  const activeNodeColor = selectedSpot
    ? catMeta[selectedSpot.cat]?.color || "#dec078"
    : "#dec078";

  // Place ring distance labels cleanly along empty WSW axis (~242 deg)
  const ringLblRad = (242 * Math.PI) / 180;

  return html`
    <div className=${`radar-dial-wrap ${compact ? "compact" : ""}`}>
      <svg viewBox="0 0 560 560" className="radar-svg" role="img" aria-label="Peta Radar Arah Kompas Radius 10 Kilometer">
        <defs>
          <radialGradient id="radarDialBg" cx="50%" cy="50%" r="52%">
            <stop offset="0%" stop-color="#1d4d37" />
            <stop offset="68%" stop-color="#112f21" />
            <stop offset="100%" stop-color="#091a12" />
          </radialGradient>
        </defs>

        <!-- Outer dark emerald dial background -->
        <circle cx=${cx} cy=${cy} r="234" fill="url(#radarDialBg)" stroke="rgba(222,192,120,0.45)" stroke-width="2" />

        <!-- Crosshair N/S/E/W + diagonal guides -->
        <line x1=${cx} y1="46" x2=${cx} y2="514" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
        <line x1="46" y1=${cy} x2="514" y2=${cy} stroke="rgba(255,255,255,0.08)" stroke-width="1" />
        <line x1="115" y1="115" x2="445" y2="445" stroke="rgba(255,255,255,0.05)" stroke-width="1" />
        <line x1="445" y1="115" x2="115" y2="445" stroke="rgba(255,255,255,0.05)" stroke-width="1" />

        <!-- Scaled concentric radius rings -->
        ${rings.map((rg) => {
          const lx = cx + rg.r * Math.sin(ringLblRad);
          const ly = cy - rg.r * Math.cos(ringLblRad);
          return html`
            <g key=${rg.label}>
              <circle
                cx=${cx}
                cy=${cy}
                r=${rg.r}
                fill="none"
                stroke="rgba(222,192,120,0.24)"
                stroke-width="1.2"
                stroke-dasharray="4 5"
              />
              <rect
                x=${lx - 18}
                y=${ly - 7.5}
                width="36"
                height="15"
                rx="7"
                fill="rgba(9,26,18,0.9)"
                stroke="rgba(222,192,120,0.35)"
                stroke-width="0.8"
              />
              <text
                x=${lx}
                y=${ly + 3}
                text-anchor="middle"
                fill="#f3e4bc"
                font-size="9.5"
                font-family="Plus Jakarta Sans, sans-serif"
                font-weight="700"
              >
                ${rg.label}
              </text>
            </g>
          `;
        })}

        <!-- Arterial road / rail corridor azimuth rays -->
        ${corridors.map((cor) => {
          const rad = (cor.az * Math.PI) / 180;
          const x2 = cx + cor.r * Math.sin(rad);
          const y2 = cy - cor.r * Math.cos(rad);
          const lx = cx + (cor.r - 18) * Math.sin(rad);
          const ly = cy - (cor.r - 18) * Math.cos(rad) - 6;
          return html`
            <g key=${cor.label} opacity="0.72">
              <line
                x1=${cx}
                y1=${cy}
                x2=${x2}
                y2=${y2}
                stroke=${cor.color}
                stroke-width="1.6"
                stroke-dasharray=${cor.dash || null}
              />
              <text
                x=${lx}
                y=${ly + 3}
                text-anchor="middle"
                fill=${cor.color}
                font-size="9"
                font-weight="700"
                font-family="Plus Jakarta Sans, sans-serif"
              >
                ${cor.label}
              </text>
            </g>
          `;
        })}

        <!-- Cardinal compass rim badges cleanly outside circle rim -->
        <text x=${cx} y="29" text-anchor="middle" fill="#dec078" font-size="11" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">U • UTARA</text>
        <text x="552" y=${cy + 4} text-anchor="end" fill="#dec078" font-size="10.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">TIMUR</text>
        <text x=${cx} y="537" text-anchor="middle" fill="#dec078" font-size="11" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">S • SELATAN</text>
        <text x="8" y=${cy + 4} text-anchor="start" fill="#dec078" font-size="10.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">BARAT</text>

        <!-- Active sightline beam to selected landmark -->
        ${selectedNode && (selectedNode.x !== cx || selectedNode.y !== cy)
          ? html`
              <line
                x1=${cx}
                y1=${cy}
                x2=${selectedNode.x}
                y2=${selectedNode.y}
                stroke=${activeNodeColor}
                stroke-width="2.4"
                stroke-opacity="0.9"
              />
            `
          : null}

        <!-- Interactive Landmark Nodes -->
        ${nodes.map(({ spot, x, y }) => {
          const isSel = selectedSpot?.id === spot.id;
          const color = catMeta[spot.cat]?.color || "#dec078";
          const isSite = spot.id === "site-center";
          const shortLbl = spot.shortTitle || spot.title;
          return html`
            <g
              key=${spot.id}
              className="radar-node-g"
              style=${{ cursor: "pointer" }}
              onClick=${() => onSelectSpot(spot)}
            >
              <title>${`${spot.title} (${spot.dist} • ${spot.driveTime || ""})`}</title>
              ${isSel
                ? html`<circle
                    cx=${x}
                    cy=${y}
                    r=${isSite ? 18 : 14}
                    fill=${color}
                    fill-opacity="0.25"
                    stroke=${color}
                    stroke-width="1.5"
                  />`
                : null}
              <circle
                cx=${x}
                cy=${y}
                r=${isSite ? 9 : isSel ? 7.5 : 5.8}
                fill=${isSite ? "#facc15" : color}
                stroke=${isSel ? "#ffffff" : "#091a12"}
                stroke-width=${isSel ? 2.4 : 1.5}
              />
              ${isSite || isSel
                ? (() => {
                    const textShown = isSite
                      ? "KPH3 (Lot 1185)"
                      : shortLbl.length > 22
                        ? `${shortLbl.slice(0, 21)}…`
                        : shortLbl;
                    const boxW = isSite ? 112 : Math.min(164, Math.max(78, textShown.length * 6.3 + 16));
                    const placeLeftSide = x > cx + 10;
                    const rectX = isSite
                      ? cx - boxW / 2
                      : placeLeftSide
                        ? Math.max(48, x - boxW - 10)
                        : Math.min(512 - boxW, x + 10);
                    const rectY = isSite ? cy + 16 : Math.max(46, Math.min(494, y - 11));
                    return html`
                      <g pointer-events="none">
                        <rect
                          x=${rectX}
                          y=${rectY}
                          width=${boxW}
                          height="20"
                          rx="9"
                          fill="rgba(9, 26, 18, 0.94)"
                          stroke=${color}
                          stroke-width="1.2"
                        />
                        <text
                          x=${rectX + boxW / 2}
                          y=${rectY + 13}
                          text-anchor="middle"
                          fill="#ffffff"
                          font-size="9.5"
                          font-weight="700"
                          font-family="Plus Jakarta Sans, sans-serif"
                        >
                          ${textShown}
                        </text>
                      </g>
                    `;
                  })()
                : null}
            </g>
          `;
        })}
      </svg>

      <!-- Compact Category Legend below radar -->
      <div className="radar-legend-row">
        ${Object.values(catMeta)
          .filter((c) => c.id !== "semua")
          .map(
            (c) => html`
              <span key=${c.id} className="radar-legend-item">
                <i style=${{ background: c.color }}></i>
                ${c.label}
              </span>
            `
          )}
      </div>
    </div>
  `;
}

export function LandmarkCardsGrid({
  spots,
  catMeta,
  selectedSpot,
  onSelectSpot,
  onJump360,
  onOpenUnitModel,
  projectGps,
  groupByProximity = false,
  darkTheme = false
}) {
  const buckets = groupByProximity
    ? [
        {
          id: "near",
          title: "Sekitar Tapak & Jarak Sangat Dekat (0 – 1 km • ±1–2 Minit)",
          items: spots.filter((s) => (s.distKm ?? 0) <= 1.0)
        },
        {
          id: "mid",
          title: "Koridor Harian & Lebuhraya LPT1 (1.1 – 4.0 km • ±3–7 Minit)",
          items: spots.filter((s) => (s.distKm ?? 0) > 1.0 && (s.distKm ?? 0) <= 4.0)
        },
        {
          id: "far",
          title: "Hab Utama, Hospital Pakar, ECRL & Lapangan Terbang (6 – 10 km)",
          items: spots.filter((s) => (s.distKm ?? 0) > 4.0)
        }
      ].filter((b) => b.items.length > 0)
    : [{ id: "all", title: null, items: spots }];

  const renderCard = (spot) => {
    const cat = catMeta[spot.cat] || { label: "Lokasi Sekitar", icon: "📍", color: "#dec078" };
    const isSel = selectedSpot?.id === spot.id;
    return html`
      <article
        key=${spot.id}
        className=${`lm-card ${isSel ? "active" : ""} ${darkTheme ? "dark" : "light"}`}
        style=${{ "--lm-accent": cat.color }}
        onClick=${() => onSelectSpot(spot)}
      >
        <div className="lm-card-top">
          <span className="lm-cat-pill">
            <span>${cat.icon || "📍"}</span>
            <span>${cat.label}</span>
          </span>
          <div className="lm-dist-stack">
            <strong className="mono">${spot.dist}</strong>
            ${spot.driveTime ? html`<small>${spot.driveTime}</small>` : null}
          </div>
        </div>

        <h4 className="lm-card-title">${spot.title}</h4>
        ${spot.bearingLabel
          ? html`<div className="lm-bearing">Arah Kompas: <strong>${spot.bearingLabel}</strong></div>`
          : null}
        <p className="lm-card-desc">${spot.desc}</p>

        <div className="lm-card-actions" onClick=${(e) => e.stopPropagation()}>
          <button
            type="button"
            className="lm-btn-360"
            onClick=${() => onJump360(spot)}
            title="Halakan kamera Panorama 360° terus ke arah lokasi ini"
          >
            Lihat Arah 360° ↗
          </button>
          ${spot.actionType && onOpenUnitModel
            ? html`<button
                type="button"
                className="lm-btn-sub"
                onClick=${() => onOpenUnitModel(spot.actionType)}
              >
                Model ${spot.actionType === "typeA" ? "Jenis A" : "Jenis B"}
              </button>`
            : null}
          ${spot.coords
            ? html`<a
                className="lm-btn-sub"
                target="_blank"
                rel="noreferrer"
                href=${`https://www.google.com/maps/dir/?api=1&origin=${projectGps.lat},${projectGps.lng}&destination=${spot.coords.lat},${spot.coords.lng}`}
              >
                Arah Peta 🧭
              </a>`
            : null}
        </div>
      </article>
    `;
  };

  return html`
    <div className=${`lm-directory ${darkTheme ? "dark" : "light"}`}>
      ${buckets.map(
        (b) => html`
          <div key=${b.id} className="lm-bucket">
            ${b.title ? html`<h4 className="lm-bucket-title">${b.title}</h4>` : null}
            <div className="lm-grid">${b.items.map(renderCard)}</div>
          </div>
        `
      )}
    </div>
  `;
}
