# Ceria Homes — Taman Kampung Padang Hills 3 (3D Interactive Client Viewer)

Interactive 3D architectural web viewer & project showcase for **Taman Kampung Padang Hills 3** (28 Exclusive Single-Storey Semi-Detached Homes in Kuantan, Pahang) developed by **Ceria Homes Sdn Bhd (928086-X)**.

Built following `software.md` guidelines:
- **Frontend Stack**: React 18 (ES Modules + `htm`), HTML5, CSS3, Three.js WebGL (`GLTFLoader`, `OrbitControls`, `RoomEnvironment`) — zero local build step required.
- **3D CAD Modeling**: Built cleanly as multi-component parametric B-Rep assemblies in **SolidCraft** (`cad-source/TypeA_SemiD.sc`, `TypeB_SemiD.sc`) and exported with hierarchical PBR materials to compressed Y-up metric `.glb` meshes (`public/models/type-a-semid.glb`, `type-b-semid.glb`) + `.step` CAD exchange files.
- **2D CAD Engineering Sheets**: Exported via **CADCraft** (`public/cad/*.dxf`, `public/cad/*.svg`) from architectural drawings.
- **Deployment Ready**: Configured for **Cloudflare Workers & Static Assets** (`wrangler.jsonc` + `src/worker.js`) as well as **Cloudflare Pages** (`public/`).

## Interactive 3D Viewer Capabilities
- **Unit Switcher**: Toggle live between **Type A (40' x 70', 22 units)** and **Type B (54'–58' x 51', 6 units)** with dual-height staggered roofline and C-portal car porch.
- **Dollhouse & Exploded Roof Lift**: Hide or smoothly lift `Roof_Assembly` to inspect the 4-bedroom, 2-bathroom interior floor plan, partitions, and furniture layout.
- **Twin Pair vs Single Unit Slice**: Slice cleanly along the central party wall (`clippingPlane`) to inspect a single Semi-D house from the interior out.
- **3 Time-of-Day Sunlight Presets**: *Pagi* (Morning), *Siang* (Daylight), and *Senja* (Golden twilight with glowing warm interior lights).
- **3D Distance Measure Tool**: Click any two points on the 3D building to measure exact real-world dimensions in meters and feet.
- **Poster Perspective & Side View Comparison**: Direct camera presets (`Perspektif 3/4`, `Hadapan`, `Sisi`, `Belakang`, `Dollhouse 3D`, `Pelan Atas`) plus room fly-to hotspots.

## Push to GitHub

Run these commands inside the `ceriahomes` directory:

```bash
cd ceriahomes
git init
git add .
git commit -m "Initial release: 3D interactive viewer for Taman Kampung Padang Hills 3"
git remote add origin https://github.com/jessicatyy-dev/ceriahomes.git
git branch -M main
git push -u origin main
```

## Deploy to Cloudflare Workers or Pages

### Option A: Cloudflare Workers (with Static Assets + `/api/*` Worker endpoints)
```bash
npm install
npx wrangler deploy
```
*(In Cloudflare Dashboard → Workers & Pages → Create → Import Git repo `jessicatyy-dev/ceriahomes`, leave Build command empty or `npm run build`, Deploy command `npx wrangler deploy`.)*

### Option B: Cloudflare Pages (Pure Static Deployment from Git)
1. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select repository **`jessicatyy-dev/ceriahomes`** (`main` branch).
3. Set **Framework preset**: `None`.
4. Set **Build command**: *(leave blank)* or `npm run build`.
5. Set **Build output directory**: `public`.
6. Click **Save and Deploy** — live in seconds!
