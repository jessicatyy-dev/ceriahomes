export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Optional lightweight API endpoints handled by Cloudflare Worker
    if (url.pathname === "/api/project") {
      return Response.json(
        {
          project: "Taman Kampung Padang Hills 3",
          developer: "Ceria Home Sdn Bhd (928086-X)",
          location: "Lot PT 156924 – Lot PT 156951 (Lot 1185), Lorong Kg. Padang Permai 24, Mukim Kuala Kuantan, Pahang",
          gps: { lat: 3.855738, lng: 103.250286 },
          totalUnits: 28,
          tenure: "Hakmilik Kekal (Freehold)",
          types: [
            { id: "type-a", label: "Rumah Berkembar Setingkat Type A", count: 22, lot: "40' x 70'" },
            { id: "type-b", label: "Rumah Berkembar Setingkat Type B", count: 6, lot: "54'-58' x 51'" }
          ]
        },
        { headers: { "Cache-Control": "public, max-age=300" } }
      );
    }

    if (url.pathname === "/api/inquiry" && request.method === "POST") {
      try {
        const body = await request.json();
        return Response.json(
          {
            ok: true,
            receivedAt: new Date().toISOString(),
            unitInterest: body.unitType || "Type A",
            message: "Pertanyaan diterima. Wakil jualan Ceria Home Sdn Bhd akan menghubungi anda.",
            contacts: ["011-113 38185", "012-638 1385", "011-113 38310", "012-638 1395"]
          },
          { status: 200 }
        );
      } catch {
        return Response.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
      }
    }

    // Serve static assets from ./public (index.html, Three.js GLB models, CAD SVG/DXF, plans)
    return env.ASSETS.fetch(request);
  }
};
