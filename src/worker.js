export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Lightweight API endpoints handled by Cloudflare Worker
    if (url.pathname === "/api/project") {
      return Response.json(
        {
          project: "Taman Kampung Padang Hills 3",
          developer: "Ceria Homes Sdn Bhd (928086-X)",
          proprietor: "Nilaitek (M) Sdn Bhd (206427-U)",
          location: "Lot PT 156924 – Lot PT 156951 (Lot 1185), Lorong Kg. Padang Permai 24, Mukim Kuala Kuantan, Pahang",
          gps: { lat: 3.855738, lng: 103.250286 },
          totalUnits: 28,
          tenure: "Hakmilik Kekal",
          approvals: {
            authority: "Majlis Bandaraya Kuantan (MBK)",
            buildingPlanRef: "Bil (2) dlm MBK/R/B PB/102/2022-D",
            buildingPlanDate: "2023-04-13",
            infraPlanRef: "Bil. (15) dlm. MPK / J / C / 30 / 2020",
            infraPlanDate: "2021-11-08",
            architect: "Zulkifli Jaffar Architect (A/Z 4)",
            engineer: "FL Loh Consultancy (Ir. Loh Fook Loon)"
          },
          types: [
            {
              id: "type-a",
              label: "Rumah Berkembar Setingkat — Jenis A",
              count: 22,
              lot: "40' x 70'",
              builtUpSqm: 128.0,
              renders: ["/assets/renders/type-a-hero.jpg", "/assets/renders/type-a-front.jpg", "/assets/renders/type-a-side.jpg"]
            },
            {
              id: "type-b",
              label: "Rumah Berkembar Setingkat — Jenis B",
              count: 6,
              lot: "54'-58' x 51'",
              builtUpSqm: 113.7,
              renders: ["/assets/renders/type-b-hero.jpg", "/assets/renders/type-b-front.jpg", "/assets/renders/type-b-side.jpg"]
            }
          ]
        },
        { headers: { "Cache-Control": "public, max-age=300" } }
      );
    }

    if (url.pathname === "/api/lots") {
      return Response.json(
        {
          project: "Taman Kampung Padang Hills 3",
          totalUnits: 28,
          ptRange: "PT 156924 – PT 156951",
          summary: { typeA: 22, typeB: 6 },
          note: "Daftar lot contoh untuk paparan interaktif — pengesahan status terkini melalui jualan Ceria Homes Sdn Bhd."
        },
        { headers: { "Cache-Control": "public, max-age=60" } }
      );
    }

    if (url.pathname === "/api/inquiry" && request.method === "POST") {
      try {
        const body = await request.json();
        const unitInterest = body?.unitType || "Jenis A";
        const selectedLot = body?.selectedLot || null;
        const theme = body?.theme || "tropika";
        const financing = body?.financing || null;
        const fitoutQuote = body?.fitoutQuote || null;
        const refCode = `KPH3-${Date.now().toString(36).slice(-5).toUpperCase()}`;
        console.log(
          JSON.stringify({
            event: "inquiry_received",
            refCode,
            unitInterest,
            selectedLot,
            theme,
            financingMode: financing?.mode || null,
            fitoutTotalRM: fitoutQuote?.totalRM || null,
            packageCount: Array.isArray(fitoutQuote?.packages) ? fitoutQuote.packages.length : 0
          })
        );
        return Response.json(
          {
            ok: true,
            refCode,
            receivedAt: new Date().toISOString(),
            unitInterest,
            selectedLot,
            theme,
            financing,
            fitoutQuote,
            message: fitoutQuote?.totalFormatted
              ? `Sebut harga 5D (${fitoutQuote.totalFormatted})${selectedLot ? ` untuk ${selectedLot}` : ""} & pertanyaan (${refCode}) diterima! Wakil Ceria Homes akan menghubungi anda.`
              : `Pertanyaan (${refCode}) diterima. Wakil jualan Ceria Homes Sdn Bhd akan menghubungi anda.`,
            contacts: ["011-113 38185", "012-638 1385", "011-113 38310", "012-638 1395"]
          },
          { status: 200 }
        );
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "inquiry_invalid_json",
            error: err instanceof Error ? err.message : String(err)
          })
        );
        return Response.json({ ok: false, error: "Format data JSON tidak sah" }, { status: 400 });
      }
    }

    // Serve static assets from ./public (index.html, Three.js GLB models, CAD SVG/DXF, MBK plans)
    return env.ASSETS.fetch(request);
  }
};
