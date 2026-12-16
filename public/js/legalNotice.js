/**
 * Pembina kongsi notis berkanun pemaju perumahan (Akta 118) dan penafian visual pemasaran.
 * Digunakan oleh laman web pameran 3D (app.js) serta templat brosur, risalah dan pelan lantai.
 */

export const STATUTORY_NOTICE_BODY_MS =
  "Segala pelan, susun atur, ilustrasi, lukisan perspektif, spesifikasi dan kemudahan yang dipaparkan adalah gambaran pelukis semata-mata dan tidak mengikut skala sebenar. Maklumat tersebut adalah bersifat indikatif sahaja dan tidak membentuk sebarang tawaran atau kontrak. Pihak pemaju berhak meminda reka bentuk, susun atur, spesifikasi, bahan binaan, kemasan dan kemudahan seperti yang dikehendaki oleh pihak berkuasa berkaitan atau mengikut keperluan, tertakluk kepada kelulusan yang berkuat kuasa. Keluasan dan ukuran adalah anggaran sahaja dan tertakluk kepada ukur halus muktamad. Gambar pembangunan dan kemudahan sekitar adalah untuk rujukan sahaja dan bukan sebahagian daripada projek ini. Iklan ini bukan merupakan suatu tawaran. Sebarang jualan tertakluk sepenuhnya kepada Perjanjian Jual dan Beli yang diluluskan di bawah Akta. Pembeli hendaklah membaca perjanjian tersebut dan mendapatkan nasihat guaman bebas sebelum membuat sebarang komitmen. Semua maklumat adalah tepat sepanjang pengetahuan pihak pemaju pada tarikh dikeluarkan dan tertakluk kepada perubahan.";

export const STATUTORY_NOTICE_BODY_EN =
  "All plans, layouts, illustrations, renderings, specifications and amenities are artist's impressions and are not to scale. They are indicative only and do not form part of any offer or contract. The developer may amend the design, layout, specifications, materials, finishes and facilities as required by the relevant authorities or as necessary, subject to the approvals in force. Areas and measurements are approximate and subject to final survey. Images of surrounding developments and facilities are for reference only and do not form part of the project. This advertisement does not constitute an offer. Any sale is governed solely by the sale and purchase agreement approved under the Act. Purchasers should read the agreement and obtain independent legal advice before committing. All information is accurate to the best of the developer's knowledge at the date of issue and is subject to change.";

export const IMPRESSION_DISCLAIMER_MS =
  "Semua visual 3D, ilustrasi, gambar, pelan lantai serta maklumat penting yang dipaparkan adalah untuk tujuan pemasaran dan gambaran pelukis semata-mata, bukan mengikut skala sebenar serta tidak membentuk sebarang tawaran atau kontrak.";

export const IMPRESSION_DISCLAIMER_EN =
  "All visuals, illustrations, images, floor plans and critical information displayed for marketing purposes are artist's impressions only, not to scale, indicative only and do not form part of any offer or contract.";

export function getLegalCopy(info = {}, { lang = "ms" } = {}) {
  const legal = info.legal || {};
  const useEn = lang === "en";

  const fallbackDev = info.developer
    ? info.regNo && info.regNo !== "NO-PENDAFTARAN-SSM"
      ? `${info.developer} (${info.regNo})`
      : info.developer
    : useEn
      ? "[Developer name]"
      : "[Nama Pemaju]";

  const developerName = legal.developerName || fallbackDev;
  const licenceNo = legal.licenceNo || (useEn ? "[licence no.]" : "[no. lesen]");
  const licenceValidUntil = legal.licenceValidUntil || (useEn ? "[date]" : "[tarikh]");
  const registeredAddress = legal.registeredAddress || (useEn ? "[registered address]" : "[alamat berdaftar]");
  const phone = legal.phone || info.contacts?.[0]?.phone || (useEn ? "[phone]" : "[no. telefon]");
  const permitNo = legal.permitNo || (useEn ? "[permit no.]" : "[no. permit]");
  const permitValidUntil = legal.permitValidUntil || (useEn ? "[date]" : "[tarikh]");
  const controllerAuthority = legal.controllerAuthority || (useEn ? "[state/authority]" : "[negeri / pihak berkuasa]");
  const projectName = legal.projectName || info.title || (useEn ? "[project name]" : "[nama projek]");
  const landDescription = legal.landDescription || info.location || (useEn ? "[land description / title / lot no.]" : "[butiran tanah / hakmilik / no. lot]");
  const tenureDesc = legal.tenureDesc || info.tenure || (useEn ? "[freehold / leasehold for __ years, expiring [date]]" : "[hakmilik kekal / pajakan __ tahun, tamat [tarikh]]");

  const importantNoticeLead = useEn
    ? `Important notice: This advertisement is issued by ${developerName} ` +
      `(Licence No. ${licenceNo}, valid until ${licenceValidUntil}), of ${registeredAddress}, Tel: ${phone}. ` +
      `Advertisement and Sale Permit No. ${permitNo}, valid until ${permitValidUntil}, issued by the Controller of Housing, ${controllerAuthority}. ` +
      `The development is known as ${projectName} on ${landDescription}, with tenure ${tenureDesc}.`
    : `Notis Penting: Iklan ini dikeluarkan oleh ${developerName} ` +
      `(No. Lesen Pemaju: ${licenceNo}, sah sehingga ${licenceValidUntil}), beralamat berdaftar di ${registeredAddress}, Tel: ${phone}. ` +
      `No. Permit Iklan dan Jualan: ${permitNo}, sah sehingga ${permitValidUntil}, dikeluarkan oleh Pengawal Perumahan, ${controllerAuthority}. ` +
      `Pembangunan ini dikenali sebagai ${projectName} di atas ${landDescription}, dengan pegangan ${tenureDesc}.`;

  const impressionBadge = useEn
    ? "Marketing Disclaimer • Artist's Impression Only"
    : "Penafian Pemasaran • Gambaran Pelukis Sahaja";

  const impressionShort = useEn
    ? legal.impressionShortEn || IMPRESSION_DISCLAIMER_EN
    : legal.impressionShort || IMPRESSION_DISCLAIMER_MS;

  const impressionCompact = useEn
    ? "Visuals, illustrations & estimates are artist's impressions and indicative only."
    : legal.impressionCompact ||
      "Semua visual 3D, ilustrasi, gambar & maklumat penting adalah gambaran pelukis serta anggaran indikatif untuk pemasaran sahaja.";

  const statutoryBody = useEn ? legal.statutoryBodyEn || STATUTORY_NOTICE_BODY_EN : legal.statutoryBody || STATUTORY_NOTICE_BODY_MS;

  return {
    developerName,
    licenceNo,
    licenceValidUntil,
    registeredAddress,
    phone,
    permitNo,
    permitValidUntil,
    controllerAuthority,
    projectName,
    landDescription,
    tenureDesc,
    impressionBadge,
    impressionShort,
    impressionCompact,
    importantNoticeLead,
    importantNoticeBody: statutoryBody,
    importantNoticeFull: `${importantNoticeLead} ${statutoryBody}`
  };
}
