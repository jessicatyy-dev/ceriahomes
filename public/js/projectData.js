export const PROJECT_INFO = {
  title: "Taman Kampung Padang Hills 3",
  subtitle: "Eksklusif 28 Unit • Rumah Berkembar Setingkat",
  tagline: "Di Mana Keselesaan Bertemu Keindahan Alam",
  description:
    "Nikmati kehidupan yang tenang dalam persekitaran hijau dan nyaman. Direka khas untuk keluarga moden, Taman Kampung Padang Hills 3 menawarkan rumah yang luas, susun atur yang praktikal serta gaya hidup yang selesa dikelilingi keindahan alam semula jadi.",
  location: "Jalan Kuantan – Sungai Lembing • Lot PT 156924 – PT 156951 (Lot 1185), Lorong Kg. Padang Permai 24, Mukim Kuala Kuantan, Pahang Darul Makmur",
  gps: "3.855738, 103.250286",
  gpsCoords: { lat: 3.855738, lng: 103.250286 },
  tenure: "Hakmilik Kekal (Freehold)",
  developer: "Ceria Home Sdn Bhd",
  regNo: "928086-X",
  summaryBadges: [
    "Hakmilik Kekal (Freehold)",
    "4 Bilik Tidur • 2 Bilik Air",
    "22 Unit Type A & 6 Unit Type B"
  ],
  contacts: [
    { phone: "011-113 38185", tel: "tel:+601111338185", wa: "https://wa.me/601111338185" },
    { phone: "012-638 1385", tel: "tel:+60126381385", wa: "https://wa.me/60126381385" },
    { phone: "011-113 38310", tel: "tel:+601111338310", wa: "https://wa.me/601111338310" },
    { phone: "012-638 1395", tel: "tel:+60126381395", wa: "https://wa.me/60126381395" }
  ],
  specs: [
    { key: "Struktur", val: "Konkrit tetulang (Reinforced Concrete)" },
    { key: "Bumbung", val: "Genting Konkrit" },
    { key: "Dinding", val: "Bata simen pada dinding" },
    { key: "Kemasan Dinding", val: "1600 mm Jubin Seramik di Bilik Mandi & Dapur" },
    { key: "Kemasan Lantai", val: "Lepaan Simen di lantai luaran, Jubin Seramik di lantai dalaman" },
    { key: "Siling", val: "Siling Asbestos / Siling Plaster" },
    { key: "Tingkap", val: "Tingkap Berbingkai Aluminium" },
    { key: "Pintu", val: "Pintu Aluminium Bergelungsur, Pintu Rata Papan Lapis & Pintu PVC" },
    { key: "Cat", val: "Dinding Luaran: Cat berasaskan akrilik • Dinding Dalaman: Cat Emulsi" },
    { key: "Sanitari", val: "Tandas duduk, Pancuran Mandi, Sinki & Sinki dapur" },
    { key: "Elektrik", val: "Punca mata lampu, punca kuasa 13 Amp & punca kipas" },
    { key: "Pagar", val: "1500 mm Pagar Berangkai (Chain-Link)" }
  ],
  amenities: [
    { dist: "0.5 km", name: "SM Pendidikan Khas Vokasional Kuantan" },
    { dist: "1.2 km", name: "BS Freshmart Bukit Goh" },
    { dist: "1.5 km", name: "KFC Bukit Goh" },
    { dist: "1.8 km", name: "Shell Bukit Goh" },
    { dist: "2.0 km", name: "SMK Indera Mahkota 2" },
    { dist: "2.2 km", name: "Kolej Profesional MARA Indera Mahkota" },
    { dist: "2.5 km", name: "Sultan Ahmad Shah Medical Centre @ IIUM (SASMEC)" },
    { dist: "2.5 km", name: "KMI Kuantan Medical Centre (KMC)" },
    { dist: "3.3 km", name: "SJKC Kuang Hwa" }
  ]
};

export const HOUSE_TYPES = {
  typeA: {
    id: "typeA",
    label: "Type A",
    title: "Rumah Berkembar Setingkat — Type A",
    unitsCount: 22,
    lotSizeFt: "40' × 70'",
    lotSizeM: "12.19 m × 21.34 m (Seunit)",
    buildingFootprint: "24'6\" × 35'4\" (7.50 m × 10.80 m seunit)",
    porchDepth: "23'9\" (7.30 m — muat 2 kereta sebelah-menyebelah)",
    rearSetback: "10'6\" (3.24 m halaman belakang + dry yard)",
    bedrooms: 4,
    bathrooms: 2,
    glbUrl: "/models/type-a-semid.glb",
    planJpg: "/assets/plan-type-a.jpg",
    planMalay: "/assets/plan-a-malay.png",
    posterRender: "/assets/poster-render-a.png",
    cadSvgFront: "/cad/type_a_elev.svg",
    cadSvgPlan: "/cad/type_a_plan.svg",
    cadDxfPlan: "/cad/type_a_plan.dxf",
    cadDxfElev: "/cad/type_a_elev.dxf",
    highlights: [
      "Anjung kereta luas 23.9' (3.8m berbumbung penuh + 3.5m laman depan)",
      "Bumbung pelana genting konkrit berterusan dengan dinding pemisah api (party wall)",
      "Ruang Tamu luas 16.4' dengan pintu gelungsur kaca 3-panel + tingkap sisi",
      "Susun atur praktikal 4 Bilik Tidur & 2 Bilik Air berjubin 1600mm",
      "Dry yard konkrit berasingan dengan pintu terus dari Dapur / Ruang Makan"
    ],
    // Three.js Y-up coordinates (X = +East, Y = +Up, Z = -PlanY)
    cameras: {
      hero: { label: "Perspektif 3/4", pos: [17.5, 7.2, 18.0], target: [0.0, 2.2, -1.8] },
      front: { label: "Pandangan Hadapan", pos: [0.0, 2.8, 22.5], target: [0.0, 2.3, -1.0] },
      side: { label: "Pandangan Sisi (Poster)", pos: [22.0, 4.2, 2.0], target: [2.0, 2.4, -3.5] },
      rear: { label: "Pandangan Belakang", pos: [0.0, 3.8, -24.0], target: [0.0, 2.3, -4.5] },
      dollhouse: { label: "Pelan 3D (Dollhouse)", pos: [10.5, 21.5, 13.5], target: [0.0, 0.8, -3.5], liftRoof: true },
      top: { label: "Pelan Atas (Top)", pos: [0.0, 27.0, -2.5], target: [0.0, 0.0, -2.5], liftRoof: true }
    },
    rooms: [
      { id: "porch", name: "Anjung Kereta", en: "Car Porch", size: "24'6\" × 23'9\" (7.50m × 7.30m)", pos: [3.8, 1.4, 3.6], cam: [11.0, 3.5, 11.0] },
      { id: "living", name: "Ruang Tamu", en: "Living Hall", size: "13'3\" × 16'4\" (4.05m × 5.00m)", pos: [5.0, 1.3, -2.5], cam: [5.0, 7.5, 3.0], liftRoof: true },
      { id: "master", name: "Bilik Utama", en: "Master Bedroom", size: "9'8\" × 11'10\" (3.00m × 3.60m)", pos: [1.5, 1.3, -1.8], cam: [1.5, 6.8, 2.5], liftRoof: true },
      { id: "kitchen", name: "Dapur & Ruang Makan", en: "Kitchen & Dining", size: "14'9\" × 8'10\" (4.50m × 2.70m)", pos: [5.2, 1.3, -6.3], cam: [8.5, 7.2, -4.0], liftRoof: true },
      { id: "bed2", name: "Bilik Tidur 2", en: "Bedroom 2", size: "9'8\" × 10'2\" (3.00m × 3.10m)", pos: [6.0, 1.3, -9.2], cam: [8.0, 7.2, -13.5], liftRoof: true },
      { id: "bed3", name: "Bilik Tidur 3", en: "Bedroom 3", size: "9'8\" × 10'2\" (3.00m × 3.10m)", pos: [1.5, 1.3, -9.0], cam: [2.0, 7.2, -14.0], liftRoof: true },
      { id: "bed4", name: "Bilik Tidur 4", en: "Bedroom 4", size: "9'8\" × 8'10\" (3.00m × 2.70m)", pos: [1.5, 1.3, -6.3], cam: [5.5, 7.5, -6.5], liftRoof: true },
      { id: "bath", name: "Bilik Air 1 & 2", en: "Bathrooms", size: "2 Bilik Air berjubin 1600mm", pos: [3.7, 1.3, -9.8], cam: [3.8, 7.5, -14.5], liftRoof: true }
    ]
  },
  typeB: {
    id: "typeB",
    label: "Type B",
    title: "Rumah Berkembar Setingkat — Type B",
    unitsCount: 6,
    lotSizeFt: "54'–58' × 51'",
    lotSizeM: "17.74 m × 15.82 m (Seunit • Ekstra Tepi)",
    buildingFootprint: "40'3\" × 21'8\" (12.27 m × 6.60 m seunit)",
    porchDepth: "20' (6.17 m anjung sisi dengan Portal Bingkai Moden)",
    rearSetback: "10' (3.05 m dry yard) + 17'9\" (5.47 m) laman tepi",
    bedrooms: 4,
    bathrooms: 2,
    glbUrl: "/models/type-b-semid.glb",
    planJpg: "/assets/plan-type-b.jpg",
    planMalay: "/assets/plan-b-malay.png",
    posterRender: "/assets/poster-render-b.png",
    cadSvgFront: "/cad/type_b_elev.svg",
    cadSvgPlan: "/cad/type_b_plan.svg",
    cadDxfPlan: "/cad/type_b_plan.dxf",
    cadDxfElev: "/cad/type_b_elev.dxf",
    highlights: [
      "Muka hadapan lebar 58 kaki (~17.7m seunit) termasuk laman tepi 17.9' (5.47m)",
      "Reka bentuk bumbung bertingkat ikonik dengan sayap Ruang Tamu lebih tinggi",
      "Bingkai C-Portal anjung kereta gelap kontemporari di sayap luar",
      "Laman taman hadapan terbuka yang luas berpagar antara dua anjung kereta",
      "Bilik Utama peribadi menghadap taman tepi dengan tingkap 3-panel penuh"
    ],
    cameras: {
      hero: { label: "Perspektif 3/4", pos: [21.5, 7.5, 19.5], target: [0.0, 2.1, -0.5] },
      front: { label: "Pandangan Hadapan", pos: [0.0, 2.8, 26.5], target: [0.0, 2.2, 0.0] },
      side: { label: "Pandangan Sisi (Poster)", pos: [24.5, 4.2, 3.5], target: [6.0, 2.3, -2.5] },
      rear: { label: "Pandangan Belakang", pos: [0.0, 3.8, -24.5], target: [0.0, 2.2, -3.0] },
      dollhouse: { label: "Pelan 3D (Dollhouse)", pos: [11.0, 23.0, 15.0], target: [0.0, 0.8, -2.0], liftRoof: true },
      top: { label: "Pelan Atas (Top)", pos: [0.0, 30.0, -1.5], target: [0.0, 0.0, -1.5], liftRoof: true }
    },
    rooms: [
      { id: "porch", name: "Anjung Kereta Portal", en: "Car Porch Wing", size: "15'8\" × 20' (4.77m × 6.17m)", pos: [9.9, 1.4, 3.1], cam: [14.0, 3.5, 11.5] },
      { id: "living", name: "Ruang Tamu & Makan", en: "Living & Dining", size: "15'8\" × 10'10\" (4.77m × 3.30m)", pos: [9.5, 1.3, -1.6], cam: [12.5, 7.2, 4.0], liftRoof: true },
      { id: "master", name: "Bilik Utama", en: "Master Bedroom", size: "11'9\" × 10'10\" (3.57m × 3.30m)", pos: [10.3, 1.3, -4.9], cam: [15.5, 7.5, -6.0], liftRoof: true },
      { id: "kitchen", name: "Dapur", en: "Kitchen", size: "10'10\" × 10'10\" (3.30m × 3.30m)", pos: [5.8, 1.3, -4.9], cam: [6.0, 7.5, -10.5], liftRoof: true },
      { id: "bed2", name: "Bilik Tidur 2", en: "Bedroom 2", size: "9'10\" × 10'10\" (3.00m × 3.30m)", pos: [1.5, 1.3, -1.6], cam: [1.5, 7.2, 4.5], liftRoof: true },
      { id: "bed3", name: "Bilik Tidur 3", en: "Bedroom 3", size: "9'6\" × 10'10\" (2.90m × 3.30m)", pos: [4.5, 1.3, -1.6], cam: [4.5, 7.2, 4.5], liftRoof: true },
      { id: "bed4", name: "Bilik Tidur 4", en: "Bedroom 4", size: "9'10\" × 10'10\" (3.00m × 3.30m)", pos: [1.5, 1.3, -4.9], cam: [1.5, 7.2, -10.5], liftRoof: true }
    ]
  }
};
