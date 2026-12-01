# WebGIS Pariwisata Abiansemal

**Pemetaan Sebaran Objek Wisata dan Akomodasi Pariwisata Berbasis WebGIS di Kecamatan Abiansemal, Kabupaten Badung**

Mata Kuliah Sistem Informasi Geografis Kebudayaan (UAS) — Universitas Hindu Indonesia · **Kelompok 7**

| Anggota | NIM |
| --- | --- |
| Ni Putu Eka Stiariningsih | 2303020084 |
| Anak Agung Ngurah Andika Pradnyana | 2303020088 |

Program Studi Sistem Informasi · Universitas Hindu Indonesia

---

## 1. Fitur Utama

| Modul | Keterangan |
| --- | --- |
| **Peta latar penuh** | Leaflet 1.9.4 sebagai latar; panel, kontrol, dan legenda melayang di atasnya |
| **Panel mengambang** | 380 px (320 px di bawah 1024 px), radius 16 px, bayangan lembut, header berisi logo + judul, dapat dilipat |
| **Marker pin lokasi** | Objek wisata = teardrop 36×44 dengan ikon kategori (daun / pura / bintang); akomodasi = teardrop 26×32 biru dengan ikon tempat tidur. Ujung pin tepat pada koordinat |
| **Cluster (Leaflet.markercluster)** | Marker bertumpuk digabung menjadi cluster bulat putih bergaris aksen; klik cluster → zoom masuk mulus. Cluster wisata dan akomodasi dipisah |
| **Popup** | Badge kategori, judul 15 px, data label:nilai, tombol *Zoom ke lokasi* (sekunder) dan *Google Maps* (utama) |
| **Pencarian (autocomplete)** | Mencari nama, wilayah, kategori, dan ID; dikelompokkan *Objek wisata* dan *Akomodasi* |
| **Filter** | Checkbox kustom dengan titik warna dan jumlah di kanan; tombol *Pilih semua* / *Kosongkan* |
| **Analisis buffer (Haversine)** | Slider radius 250–2000 m dengan label melayang, target *Semua objek wisata* atau satu objek, lingkaran tumbuh dari nol, akomodasi luar buffer diredupkan |
| **Statistik** | Tiga angka sejajar (objek wisata / akomodasi / desa) dengan efek hitung naik |
| **Legenda** | Mengambang di kanan bawah di atas pemilih peta dasar, dapat dilipat |
| **Pemilih peta dasar** | Tiga thumbnail (Terang / Jalan / Satelit) di kanan bawah |
| **Responsif** | < 768 px: peta layar penuh, pencarian melayang, panel jadi bottom sheet tiga posisi (tertutup / setengah / penuh) |
| **Gerak** | Marker masuk bergiliran, buffer tumbuh, hitung naik 500 ms, tab bergeser, popup fade + scale, hormati `prefers-reduced-motion` |

---

## 2. Struktur Folder

```
web-gis-abiansemal/
├── index.html          # Peta latar, panel mengambang, kontrol peta
├── css/
│   └── style.css       # Token warna, tipografi, komponen, animasi, responsif
├── js/
│   ├── data.js         # SATU-SATUNYA sumber data (9 objek wisata + 18 akomodasi)
│   └── app.js          # Logika peta, cluster, marker, filter, buffer, CSV
└── README.md
```

Tanpa framework, tanpa *build tools*, tanpa `localStorage`, tanpa API key.

---

## 3. Cara Menjalankan

### Opsi A — Klik ganda

Klik ganda `index.html`. Seluruh data terbaca dari `js/data.js` (jalur relatif).
Semua sumber tile berasal dari Esri sehingga dapat diakses tanpa server.

### Opsi B — Server lokal (disarankan)

```bash
python -m http.server 8000
# atau
npx serve .
```

Buka `http://localhost:8000`.

---

## 4. Deploy ke GitHub Pages

1. Buat repository baru di GitHub.
2. Unggah isi folder:
   ```bash
   git init
   git add index.html css js README.md
   git commit -m "WebGIS Pariwisata Abiansemal - Kelompok 7"
   git branch -M main
   git remote add origin https://github.com/<USERNAME>/webgis-abiansemal.git
   git push -u origin main
   ```
3. **Settings → Pages**: Source `Deploy from a branch`, Branch `main` / `(root)`.
4. Akses `https://<USERNAME>.github.io/webgis-abiansemal/`.

---

## 5. Sumber Peta

| Pilihan | Sumber | Atribusi |
| --- | --- | --- |
| Jalan (default) | Esri World Street Map | Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap contributors |
| Terang | Esri Light Gray Canvas | Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap contributors |
| Satelit | Esri World Imagery | Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics |

Seluruh sumber tile berasal dari Esri: gratis, tanpa API key, dan dapat diakses
langsung dari `file://` tanpa server. Tidak ada kunci API di dalam kode.

---

## 6. Metode Analisis

Jarak dihitung dengan **rumus Haversine** (meter, R = 6.371.000):

```
a = sin²(Δφ/2) + cos φ₁ · cos φ₂ · sin²(Δλ/2)
c = 2 · atan2(√a, √(1−a))
d = R · c
```

Sebuah akomodasi berstatus **di dalam buffer** bila jarak minimumnya ke salah satu
objek wisata ≤ radius. Satu akomodasi boleh masuk ke beberapa buffer sekaligus.

Kolom CSV: `ID Akomodasi`, `Nama`, `Jenis`, `Objek Wisata Terdekat`, `Jarak (m)`, `Status`.

---

## 7. Catatan Teknis

* **Data tunggal** — seluruh antarmuka dibangun dari `js/data.js`.
* **Ikon** — seluruh ikon digambar sebagai SVG inline; tidak ada pustaka ikon eksternal.
* **Warna** — satu aksen UI (#0F5F4A). Warna kategori hanya pada marker, buffer, dan titik kecil.
* **Cluster** — `Leaflet.markercluster` (CDN) dengan `iconCreateFunction` sendiri;
  `disableClusteringAtZoom: 17` agar pin tunggal tampil saat zoom cukup dekat.
* **Animasi** — berbasis `requestAnimationFrame` dengan cadangan `setTimeout`,
  sehingga nilai akhir tetap tampil meski animasi tidak sempat berjalan.
* **Aksesibilitas** — pola `role="tablist"`, label pada seluruh input, fokus terlihat,
  `aria-live` untuk notifikasi.
* **Tanpa error console** — diuji pada Chromium (1366 px, 1024 px, dan 375 px).
