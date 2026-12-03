/* ==========================================================================
   WEBGIS PARIWISATA ABANSEMAL - SUMBER DATA
   --------------------------------------------------------------------------
   Pemetaan Sebaran Objek Wisata dan Akomodasi Pariwisata
   Kecamatan Abiansemal, Kabupaten Badung, Bali
   Kelompok 7 - Universitas Hindu Indonesia
   --------------------------------------------------------------------------
   File ini adalah SATU-SATUNYA sumber data aplikasi.
   Seluruh antarmuka (peta, filter, daftar, statistik, buffer, CSV)
   dibangun dari data di bawah ini - tidak ada data yang di-hard-code di UI.
   ========================================================================== */

/* --------------------------------------------------------------------------
   1. OBJEK WISATA (9 titik)
   -------------------------------------------------------------------------- */
const objekWisata = [
  { id: "WST-001", nama: "Alas Pala Sangeh", kategori: "Wisata Alam", wilayah: "Desa Sangeh", lat: -8.4815663, lng: 115.2039709, foto: ["img/wst-001-1.jpg"] },
  { id: "WST-002", nama: "Tirta Taman Mumbul dan Pancoran Solas", kategori: "Wisata Religi dan Spiritual", wilayah: "Desa Sangeh", lat: -8.4845299, lng: 115.2101704, foto: ["img/wst-002-1.jpg", "img/wst-002-2.jpg"] },
  { id: "WST-003", nama: "Taman Beji Griya Waterfall", kategori: "Wisata Religi dan Spiritual", wilayah: "Desa Punggul", lat: -8.5033678, lng: 115.2161727, foto: ["img/wst-003-1.jpg", "img/wst-003-2.jpg"] },
  { id: "WST-004", nama: "Karang Dalem Water Spring", kategori: "Wisata Alam", wilayah: "Desa Bongkasa Pertiwi", lat: -8.4705162, lng: 115.2385073, foto: ["img/wst-004-1.jpg"] },
  { id: "WST-005", nama: "Pertiwi Jungle Swing dan Cafe", kategori: "Wisata Petualangan dan Rekreasi", wilayah: "Desa Bongkasa Pertiwi", lat: -8.4698941, lng: 115.237516, foto: ["img/wst-005-1.jpg", "img/wst-005-2.jpg"] },
  { id: "WST-006", nama: "Pertiwi Adventure Bali", kategori: "Wisata Petualangan dan Rekreasi", wilayah: "Desa Bongkasa Pertiwi", lat: -8.4658384, lng: 115.2354071, foto: ["img/wst-006-1.jpg"] },
  { id: "WST-007", nama: "Sky Swing Bali", kategori: "Wisata Petualangan dan Rekreasi", wilayah: "Desa Bongkasa Pertiwi", lat: -8.4610483, lng: 115.2339922, foto: ["img/wst-007-1.jpg"] },
  { id: "WST-008", nama: "Taman Gili Dukuh", kategori: "Wisata Alam", wilayah: "Desa Blahkiuh", lat: -8.5101356, lng: 115.204117, foto: ["img/wst-008-1.jpg"] },
  { id: "WST-009", nama: "Beji Healing", kategori: "Wisata Religi dan Spiritual", wilayah: "Desa Abiansemal Dauh Yeh Cani", lat: -8.5234324, lng: 115.1973538, foto: ["img/wst-009-1.jpg"] }
];

/* --------------------------------------------------------------------------
   2. AKOMODASI PARIWISATA (18 titik)
   -------------------------------------------------------------------------- */
const akomodasi = [
  { id: "AKM-001", nama: "Pondok Sayan Homestay", jenis: "Homestay", wilayah: "Desa Bongkasa", lat: -8.5073172, lng: 115.2304746, foto: ["img/akm-001-1.jpg"] },
  { id: "AKM-002", nama: "Alam Pracetha Bali", jenis: "Hotel", wilayah: "Desa Bongkasa", lat: -8.526817, lng: 115.2275677, foto: ["img/akm-002-1.jpg"] },
  { id: "AKM-003", nama: "Permata Ayung Private Estate", jenis: "Hotel", wilayah: "Desa Bongkasa", lat: -8.5250324, lng: 115.2279964, foto: ["img/akm-003-1.jpg"] },
  { id: "AKM-004", nama: "Amara Giri 1 Villa Gateway", jenis: "Villa", wilayah: "Desa Bongkasa", lat: -8.4598882, lng: 115.2361903, foto: ["img/akm-004-1.jpg"] },
  { id: "AKM-005", nama: "Sunrise Heaven Villa", jenis: "Villa", wilayah: "Desa Bongkasa", lat: -8.4600096, lng: 115.2360917, foto: [] },
  { id: "AKM-006", nama: "Pulasari House", jenis: "Guest House", wilayah: "Desa Bongkasa", lat: -8.4610382, lng: 115.2360845, foto: ["img/akm-006-1.jpg"] },
  { id: "AKM-007", nama: "Nandhi Private House Rice Field View", jenis: "Homestay", wilayah: "Desa Bongkasa", lat: -8.4610271, lng: 115.2361873, foto: ["img/akm-007-1.jpg"] },
  { id: "AKM-008", nama: "Glowsa Private Guest House", jenis: "Villa", wilayah: "Desa Bongkasa", lat: -8.4684751, lng: 115.2396448, foto: ["img/akm-008-1.jpg"] },
  { id: "AKM-009", nama: "Nalar House Jungle View", jenis: "Hotel", wilayah: "Desa Bongkasa", lat: -8.4603324, lng: 115.2368881, foto: ["img/akm-009-1.jpg"] },
  { id: "AKM-010", nama: "Sri Laba Villa", jenis: "Villa", wilayah: "Desa Bongkasa", lat: -8.4601158, lng: 115.2326141, foto: ["img/akm-010-1.jpg"] },
  { id: "AKM-011", nama: "Villa Manis 2 Bedroom Private Pool View Jungle", jenis: "Villa", wilayah: "Desa Bongkasa", lat: -8.460936, lng: 115.2362139, foto: ["img/akm-011-1.jpg"] },
  { id: "AKM-012", nama: "Sangeh Lodge", jenis: "Villa", wilayah: "Desa Sangeh", lat: -8.4942683, lng: 115.2054777, foto: ["img/akm-012-1.jpg"] },
  { id: "AKM-013", nama: "Penet Sangeh Guest House", jenis: "Apartment Rental", wilayah: "Desa Sangeh", lat: -8.4841385, lng: 115.2025911, foto: ["img/akm-013-1.jpg"] },
  { id: "AKM-014", nama: "The Lavana Cahaya Homestay Sangeh", jenis: "Villa", wilayah: "Desa Sangeh", lat: -8.4941922, lng: 115.2029656, foto: ["img/akm-014-1.jpg"] },
  { id: "AKM-015", nama: "The Lanaya Villa", jenis: "Villa", wilayah: "Desa Punggul", lat: -8.5024536, lng: 115.2201165, foto: ["img/akm-015-1.jpg", "img/akm-015-2.jpg"] },
  { id: "AKM-016", nama: "Pitu A Punggul Village Escape", jenis: "Villa", wilayah: "Desa Punggul", lat: -8.492821, lng: 115.2192599, foto: ["img/akm-016-1.jpg"] },
  { id: "AKM-017", nama: "Griyaku Homestay", jenis: "Guest House", wilayah: "Desa Blahkiuh", lat: -8.5115736, lng: 115.2037509, foto: ["img/akm-017-1.jpg"] },
  { id: "AKM-018", nama: "Karauci Homestay", jenis: "Homestay", wilayah: "Desa Abiansemal Dauh Yeh Cani", lat: -8.5241168, lng: 115.1970772, foto: ["img/akm-018-1.jpg"] }
];

/* --------------------------------------------------------------------------
   3. METADATA KATEGORI WISATA
   Warna & ikon dipakai pada marker, buffer, dan titik kecil di daftar.
   -------------------------------------------------------------------------- */
const KATEGORI_WISATA = [
  { nama: "Wisata Alam", warna: "#2E9B5F", ikon: "daun" },
  { nama: "Wisata Religi dan Spiritual", warna: "#8B5CF6", ikon: "pura" },
  { nama: "Wisata Petualangan dan Rekreasi", warna: "#F28C28", ikon: "bintang" }
];

/* --------------------------------------------------------------------------
   4. METADATA JENIS AKOMODASI
   Semua jenis memakai satu warna; pembedaan hanya lewat singkatan huruf.
   -------------------------------------------------------------------------- */
const JENIS_AKOMODASI = [
  { nama: "Villa", warna: "#2563EB", singkat: "VIL" },
  { nama: "Homestay", warna: "#2563EB", singkat: "HM" },
  { nama: "Guest House", warna: "#2563EB", singkat: "GH" },
  { nama: "Hotel", warna: "#2563EB", singkat: "HTL" },
  { nama: "Apartment Rental", warna: "#2563EB", singkat: "APT" }
];

/* --------------------------------------------------------------------------
   5. INFORMASI PROYEK (dipakai pada tab Tentang)
   -------------------------------------------------------------------------- */
const INFO_PROYEK = {
  judul:
    "Pemetaan Sebaran Objek Wisata dan Akomodasi Pariwisata Berbasis WebGIS " +
    "di Kecamatan Abiansemal, Kabupaten Badung",
  singkat: "WebGIS Pariwisata Abiansemal",
  lokasi: "Kecamatan Abiansemal, Kabupaten Badung, Provinsi Bali",
  deskripsi:
    "Aplikasi WebGIS untuk memetakan dan menganalisis sebaran objek wisata serta akomodasi pariwisata di " +
    "Kecamatan Abiansemal. Peta interaktif menampilkan objek wisata dan akomodasi dengan sistem filter " +
    "kategori, pencarian cepat, serta analisis buffer berbasis jarak Haversine untuk menilai kedekatan " +
    "akomodasi terhadap objek wisata.",
  metode: [
    "Leaflet 1.9.4 - pustaka pemetaan interaktif berbasis JavaScript.",
    "OpenStreetMap (peta jalan), CARTO Positron (peta terang), dan Esri World Imagery (citra satelit).",
    "Analisis buffer memakai rumus Haversine (besar sudut bola, radius bumi 6.371.000 meter).",
    "Filter, daftar lokasi, statistik, dan unduhan CSV dibangun langsung dari js/data.js."
  ],
  sumberBatas: "Batas administrasi: © OpenStreetMap contributors (ODbL)",
  kelompok: [
    { nama: "Ni Putu Eka Stiariningsih", nim: "2303020084" },
    { nama: "Anak Agung Ngurah Andika Pradnyana", nim: "2303020088" }
  ],
  mataKuliah: "Sistem Informasi Geografis Kebudayaan",
  prodi: "Program Studi Sistem Informasi",
  universitas: "Universitas Hindu Indonesia"
};
