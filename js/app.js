/* ==========================================================================
   WEBGIS PARIWISATA ABANSEMAL - LOGIKA APLIKASI
   --------------------------------------------------------------------------
   Peta sebagai latar, panel mengambang, marker pin, cluster, dan animasi.
   Seluruh antarmuka dibangun dari data pada js/data.js.
   ========================================================================== */
(function () {
  "use strict";

  /* ======================================================================
     BATAS WILAYAH & STATE OVERVIEW
     ====================================================================== */

  /** Zoom minimum agar marker/cluster ditampilkan. Di atas zoom ini aplikasi
      berada pada state "overview": hanya batas kecamatan yang terlihat. */
  const MARKER_MIN_ZOOM = 14;

  /** Luar dari state overview (marker tampil) */
  let modeLokasi = false;
  let layerBatas = null;
  let layerTopeng = null;
  let labelBatas = null;

  /** Luas berorientasi (shoelace) untuk memastikan arah cincin */
  function luasTertutup(ring) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += (ring[j][0] * ring[i][1]) - (ring[i][0] * ring[j][1]);
    }
    return a / 2;
  }

  /** Warna garis batas menyesuaikan peta dasar (satelit → putih) */
  function warnaBatas() {
    return state.baseLayer === "satelit" ? "#FFFFFF" : "#0F5F4A";
  }

  /** Bangun layer batas, topeng, dan label */
  function inisialisasiBatas() {
    if (typeof BATAS_ABIANSEMAL === "undefined" || !BATAS_ABIANSEMAL) return false;
    const geo = BATAS_ABIANSEMAL;
    const koord = geo.geometry.type === "Polygon" ? geo.geometry.coordinates : geo.geometry.coordinates.flat();

    /* Cincin dunia (untuk topeng) */
    const dunia = [[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]];

    /* Agar lubang topeng tampil pada aturan winding, arah cincin batas
       dibalik bila searah dengan cincin dunia. */
    const rings = koord.map(function (r) { return r.slice(); });
    if (rings.length && Math.sign(luasTertutup(rings[0])) === Math.sign(luasTertutup(dunia))) {
      rings[0] = rings[0].slice().reverse();
    }

    layerBatas = L.geoJSON(geo, {
      style: function () {
        return {
          color: warnaBatas(),
          weight: 2.5,
          fillColor: warnaBatas(),
          fillOpacity: 0.12,
          interactive: true
        };
      },
      onEachFeature: function (f, layer) {
        layer.on("click", function (e) {
          /* Klik di dalam wilayah pada state overview = zoom ke lokasi */
          if (!modeLokasi) {
            map.flyTo(e.latlng, MARKER_MIN_ZOOM, { duration: 0.8, easeLinearity: 0.25 });
          }
        });
      }
    });

    /* Topeng: dunia dikurangi batas kecamatan (area luar diredupkan) */
    layerTopeng = L.polygon([dunia].concat(rings), {
      stroke: false,
      fillColor: "#FFFFFF",
      fillOpacity: 0.55,
      interactive: false,
      className: "topeng-batas"
    });

    /* Label di tengah wilayah */
    const tengah = L.geoJSON(geo).getBounds().getCenter();
    labelBatas = L.marker(tengah, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: "label-batas",
        html: "<span>" + esc(geo.properties && geo.properties.name ? geo.properties.name : "Kecamatan Abiansemal") + "</span>",
        iconSize: [0, 0]
      })
    });

    return true;
  }

  /** Tampilkan / sembunyikan batas, topeng, dan label */
  function tampilkanBatas(tampil) {
    if (!layerBatas) return;
    [layerBatas, layerTopeng, labelBatas].forEach(function (layer) {
      if (!layer) return;
      const ada = map.hasLayer(layer);
      if (tampil && !ada) layer.addTo(map);
      if (!tampil && ada) layer.remove();
    });
    if (layerBatas) {
      layerBatas.setStyle({
        color: warnaBatas(),
        fillColor: warnaBatas()
      });
    }
  }

  /**
   * Tampilkan / sembunyikan marker, cluster, dan buffer.
   * Grup cluster tetap menempel di peta (tidak dilepas) agar tidak memicu
   * bug siklus add/remove pada Leaflet.markercluster; yang dikosongkan adalah
   * isi grupnya.
   */
  function tampilkanLokasi(tampil) {
    if (tampil) return;
    clusterWisata.clearLayers();
    clusterAkomodasi.clearLayers();
    circlesBuffer.forEach(function (c) { c.remove(); });
    circlesBuffer.clear();
    circlesFading.forEach(function (c) { c.remove(); });
    circlesFading = [];
  }

  /** Sinkronkan tampilan dengan state overview / lokasi */
  function perbaruiTampilanOverview() {
    const tampil = map.getZoom() >= MARKER_MIN_ZOOM;
    if (tampil === modeLokasi) return;
    modeLokasi = tampil;

    if (tampil) {
      /* Marker muncul dengan animasi (stagger 30 ms pada tiap pin) */
      tampilkanLokasi(true);
      tampilkanBatas(false);
      if (el.hintCard) el.hintCard.classList.add("is-hide");
    } else {
      /* Kembali ke overview: sembunyikan marker, tampilkan batas & petunjuk */
      tampilkanLokasi(false);
      tampilkanBatas(true);
      if (el.hintCard) el.hintCard.classList.remove("is-hide");
      /* Statistik & filter tetap bekerja although marker belum tampil */
    }
    segarkanSemua(true);
  }

  /** Tampilan awal: seluruh batas kecamatan */
  function tampilanOverview() {
    if (!layerBatas) {
      /* Tanpa data batas: langsung tampilkan semua lokasi */
      modeLokasi = true;
      tampilkanLokasi(true);
      return;
    }
    const b = layerBatas.getBounds();
    const kiriPanel = isMobile() ? 16 : 420;
    map.fitBounds(b, {
      paddingTopLeft: [kiriPanel, 40],
      paddingBottomRight: [40, 120],
      maxZoom: MARKER_MIN_ZOOM - 1,
      animate: false
    });
    /* Batasi pan: area sekitar kecamatan dengan margin ~15 km */
    const tengahLat = b.getCenter().lat;
    const mLat = 15 / 111;
    const mLng = 15 / (111 * Math.cos((tengahLat * Math.PI) / 180));
    map.setMaxBounds(L.latLngBounds(
      L.latLng(b.getSouth() - mLat, b.getWest() - mLng),
      L.latLng(b.getNorth() + mLat, b.getEast() + mLng)
    ));
    map.setMinZoom(10);
    modeLokasi = false;
    tampilkanLokasi(false);
    tampilkanBatas(true);
    if (el.hintCard) el.hintCard.classList.remove("is-hide");
  }

  /* ======================================================================
     1. KONSTANTA & KONEKTOR
     ====================================================================== */

  const R_BUMI = 6371000;
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

  /** Ikon SVG inline (gaya Lucide, digambar sendiri) */
  const ICON = {
    daun:
      '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>' +
      '<path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    pura:
      '<path d="M12 2 3 7v2h18V7L12 2Z"/>' +
      '<path d="M5 11v8M9.5 11v8M14.5 11v8M19 11v8M3 21h18"/>',
    bintang:
      '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z"/>',
    kasur:
      '<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
    centang: '<path d="M20 6 9 17l-5-5"/>',
    kosong:
      '<path d="M9 17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2"/>' +
      '<path d="M7 9h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/>' +
      '<path d="M12 12v4"/>'
  };

  /** Referensi elemen DOM */
  const el = {
    app: document.getElementById("app"),
    map: document.getElementById("map"),
    panel: document.getElementById("panel"),
    collapsePanel: document.getElementById("collapsePanel"),
    reopenPanel: document.getElementById("reopenPanel"),
    sheetHandle: document.getElementById("sheetHandle"),
    sheetFab: document.getElementById("sheetFab"),
    tabbar: document.getElementById("tabbar"),
    tabIndicator: document.getElementById("tabIndicator"),
    panels: document.getElementById("panels"),
    searchInput: document.getElementById("searchInput"),
    searchClear: document.getElementById("searchClear"),
    searchResults: document.getElementById("searchResults"),
    filterWisata: document.getElementById("filterWisata"),
    filterAkomodasi: document.getElementById("filterAkomodasi"),
    stats: {
      wisata: document.getElementById("statWisata"),
      akomodasi: document.getElementById("statAkomodasi"),
      desa: document.getElementById("statDesa")
    },
    bufferToggle: document.getElementById("bufferToggle"),
    radiusRange: document.getElementById("radiusRange"),
    radiusValue: document.getElementById("radiusValue"),
    radiusBubble: document.getElementById("radiusBubble"),
    bufferTarget: document.getElementById("bufferTarget"),
    bufferSummary: document.getElementById("bufferSummary"),
    bufferBar: document.getElementById("bufferBar"),
    bufferTableBody: document.getElementById("bufferTableBody"),
    outsideList: document.getElementById("outsideList"),
    downloadCsv: document.getElementById("downloadCsv"),
    daftarList: document.getElementById("daftarList"),
    daftarHint: document.getElementById("daftarHint"),
    legend: document.getElementById("legend"),
    legendBody: document.getElementById("legendBody"),
    legendToggle: document.getElementById("legendToggle"),
    basemap: document.getElementById("basemap"),
    hintCard: document.getElementById("hintCard"),
    showAllBtn: document.getElementById("showAllBtn"),
    zoomIn: document.getElementById("zoomIn"),
    zoomOut: document.getElementById("zoomOut"),
    resetView: document.getElementById("resetView"),
    toastHost: document.getElementById("toastHost")
  };

  const metaKategori = new Map(KATEGORI_WISATA.map(function (k) { return [k.nama, k]; }));
  const metaJenis = new Map(JENIS_AKOMODASI.map(function (j) { return [j.nama, j]; }));

  const state = {
    baseLayer: "jalan",
    filterWisata: new Set(KATEGORI_WISATA.map(function (k) { return k.nama; })),
    filterAkomodasi: new Set(JENIS_AKOMODASI.map(function (j) { return j.nama; })),
    radius: 500,
    bufferOn: true,
    bufferTarget: "all",
    activeId: null,
    selectedId: null,
    galeri: new Map(), /* id lokasi -> indeks foto yang sedang tampil */
    sheet: "half"
  };

  let map = null;
  let tileLayer = null;
  let clusterWisata = null;
  let clusterAkomodasi = null;

  const regWisata = new Map();
  const regAkomodasi = new Map();

  /** Lingkaran buffer yang sedang digambar (id -> circle) */
  const circlesBuffer = new Map();
  /** Lingkaran yang sedang memudar (dilepas saat buffer dinyalakan lagi) */
  let circlesFading = [];

  /* ======================================================================
     2. UTILITAS & ANIMASI
     ====================================================================== */

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /** Jarak dua titik koordinat dengan rumus Haversine (meter) */
  function haversine(lat1, lng1, lat2, lng2) {
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLng = (lng2 - lng1) * rad;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R_BUMI * c;
  }

  function formatJarak(m) {
    if (m === null || m === undefined || isNaN(m)) return "—";
    if (m < 1000) return Math.round(m) + " m";
    return (m / 1000).toFixed(1).replace(".", ",") + " km";
  }

  function formatKoordinat(lat, lng) {
    return lat.toFixed(6) + ", " + lng.toFixed(6);
  }

  /** Meredam (ease-out cubic, mendekati kurva cubic-bezier(.22,1,.36,1)) */
  function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /**
   * Animasi nilai kontinu.
   * Nilai akhir selalu dijamin melalui setTimeout cadangan, sehingga tampilan
   * tetap benar walau requestAnimationFrame tidak berjalan (mis. tab latar).
   */
  function tween(durasi, langkah, selesai) {
    let sudahSelesai = false;
    const akhir = function () {
      if (sudahSelesai) return;
      sudahSelesai = true;
      if (selesai) selesai();
    };
    const mulai = performance.now();
    function langkahFrame(now) {
      const t = Math.min(1, (now - mulai) / durasi);
      langkah(easeOut(t), t);
      if (t < 1) requestAnimationFrame(langkahFrame);
      else akhir();
    }
    requestAnimationFrame(langkahFrame);
    window.setTimeout(akhir, durasi + 90);
  }

  /** Efek hitung naik; nilai akhir langsung dipastikan */
  function hitungNaik(node, ke, durasi) {
    if (!node) return;
    const dari = isNaN(parseInt(node.textContent.replace(/\D/g, ""), 10))
      ? 0
      : parseInt(node.textContent.replace(/\D/g, ""), 10);
    const target = ke;
    node.textContent = String(target); /* nilai akhir selalu tampil */
    if (dari === target) return;
    tween(durasi || 500, function (e) {
      node.textContent = String(Math.round(dari + (target - dari) * e));
    }, function () {
      node.textContent = String(target);
    });
  }

  /** Hitung naik untuk semua elemen ber-atribut data-to */
  function hitungNaikSemua(root, durasi) {
    (root || document).querySelectorAll("[data-to]").forEach(function (n) {
      hitungNaik(n, parseInt(n.getAttribute("data-to"), 10), durasi);
    });
  }

  /** Notifikasi ringkas: hanya satu aktif, hilang sendiri */
  function toast(pesan) {
    const host = el.toastHost;
    const lama = host.querySelector(".toast");
    if (lama) lama.remove();
    const box = document.createElement("div");
    box.className = "toast";
    box.textContent = pesan;
    host.appendChild(box);
    window.setTimeout(function () { box.remove(); }, 1500);
  }

  /* ======================================================================
     3. PETA DASAR
     ====================================================================== */

  /**
   * Sumber tile: seluruhnya Esri, gratis dan tanpa API key,
   * sehingga dapat dibuka langsung dari file:// tanpa server.
   *
   * maxNativeZoom = zoom tertinggi yang benar-benar berisi tile. Leaflet
   * memakai tile zoom ini lalu memperbesar (upscale) untuk zoom di atasnya,
   * sehingga peta tidak pernah menampilkan petak kosong.
   * Diuji: Light Gray & Street Map berisi tile sungguhan sampai z16
   * (di atas itu Esri mengirim gambar kosong), imagery sampai z18 di Bali.
   */
  const TILE_DEFS = {
    /* Terang - Esri Light Gray Canvas */
    terang: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      attr: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxNativeZoom: 16,
      maxZoom: 19
    },
    /* Jalan - Esri World Street Map */
    jalan: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      attr: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxNativeZoom: 16,
      maxZoom: 19
    },
    /* Satelit - Esri World Imagery */
    satelit: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attr: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxNativeZoom: 18,
      maxZoom: 19
    }
  };

  /** Ganti peta dasar */
  function setBaseLayer(jenis, senyap) {
    state.baseLayer = jenis;
    const def = TILE_DEFS[jenis] || TILE_DEFS.jalan;

    if (tileLayer) map.removeLayer(tileLayer);
    tileLayer = L.tileLayer(def.url, {
      attribution: def.attr,
      maxNativeZoom: def.maxNativeZoom,
      maxZoom: def.maxZoom,
      crossOrigin: true
    }).addTo(map);
    tileLayer.bringToBack();

    if (map.getMaxZoom() !== def.maxZoom) map.setMaxZoom(def.maxZoom);

    el.basemap.querySelectorAll("[data-layer]").forEach(function (btn) {
      const on = btn.dataset.layer === jenis;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    /* Garis batas menyesuaikan peta dasar (putih pada citra satelit) */
    if (layerBatas) {
      layerBatas.setStyle({ color: warnaBatas(), fillColor: warnaBatas() });
    }

    if (!senyap) {
      const nama = jenis === "terang" ? "Terang" : jenis === "jalan" ? "Jalan" : "Satelit";
      toast("Peta dasar: " + nama);
    }
  }

  /* ======================================================================
     4. MARKER PIN & CLUSTER
     ====================================================================== */

  /** Pin teardrop objek wisata 36x44 */
  function pinWisataSVG(warna, ikon) {
    return (
      '<svg viewBox="0 0 36 44" width="36" height="44" aria-hidden="true">' +
      '<path d="M18 43.4C14.6 37 3 24.6 3 16.8a15 15 0 1 1 30 0c0 7.8-11.6 20.2-15 26.6Z" ' +
      'fill="' + warna + '" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>' +
      '<g transform="translate(18 16.8) scale(.52) translate(-12 -12)" fill="none" stroke="#FFFFFF" ' +
      'stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + (ICON[ikon] || "") + "</g>" +
      "</svg>"
    );
  }

  /** Pin teardrop akomodasi 26x32 */
  function pinAkomodasiSVG() {
    return (
      '<svg viewBox="0 0 26 32" width="26" height="32" aria-hidden="true">' +
      '<path d="M13 31.4C10.8 26.6 2 17.6 2 11.6a11 11 0 1 1 22 0c0 6-8.8 15-11 19.8Z" ' +
      'fill="#2563EB" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>' +
      '<g transform="translate(13 11.6) scale(.4) translate(-12 -12)" fill="none" stroke="#FFFFFF" ' +
      'stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + ICON.kasur + "</g>" +
      "</svg>"
    );
  }

  /** Ikon cluster: bulat putih bergaris aksen */
  function iconCluster() {
    return function (cluster) {
      const n = cluster.getChildCount();
      const size = n < 10 ? 40 : n < 30 ? 46 : 52;
      return L.divIcon({
        html: '<div class="cluster" style="width:' + size + "px;height:" + size + 'px"><span>' + n + "</span></div>",
        className: "cluster-icon",
        iconSize: [size, size]
      });
    };
  }

  /** Terapkan kelas penanda pada pin (terpilih) */
  function terapkanGayaPin() {
    [regWisata, regAkomodasi].forEach(function (reg) {
      reg.forEach(function (rec, id) {
        const elIcon = rec.marker.getElement();
        if (!elIcon) return;
        const pin = elIcon.querySelector(".pin");
        if (!pin) return;
        pin.classList.toggle("is-selected", state.selectedId === id);
      });
    });
  }

  /** Pesan masuk marker: animasi jatuh, tooltip, dan keadaan terpilih */
  function pasangMarker(rec, tipe, index) {
    const m = rec.marker;

    m.bindTooltip(rec.data.nama, {
      direction: "top",
      offset: tipe === "wisata" ? [0, -38] : [0, -28],
      className: "pin-tip",
      opacity: 1
    });

    m.on("add", function () {
      const root = m.getElement();
      if (!root) return;
      const pin = root.querySelector(".pin");
      if (!pin) return;
      pin.classList.remove("is-enter");
      pin.style.setProperty("--i", String(index));
      /* paksa mulai ulang animasi */
      void pin.offsetWidth;
      pin.classList.add("is-enter");
      pin.addEventListener(
        "animationend",
        function () { pin.classList.remove("is-enter"); },
        { once: true }
      );
      terapkanGayaPin();
    });

    m.on("click", function () {
      state.selectedId = rec.data.id;
      terapkanGayaPin();
    });

    m.on("popupclose", function () {
      if (state.selectedId === rec.data.id) {
        state.selectedId = null;
        terapkanGayaPin();
      }
    });
  }

  /**
   * Opsi popup: autoPan dengan padding yang disesuaikan dengan layout.
   * Desktop: sisakan ruang panel kiri (380 px) dan tepi atas.
   * Mobile: sisakan ruang untuk pencarian di atas dan bottom sheet di bawah.
   */
  function opsiPopup() {
    if (!isMobile()) {
      return {
        minWidth: 300,
        maxWidth: 320,
        autoPan: true,
        autoPanPaddingTopLeft: [420, 90],
        autoPanPaddingBottomRight: [90, 90],
        keepInView: false
      };
    }
    /* Mobile: ruang bawah mengikuti tinggi sheet agar popup tidak tertutup.
       Bila sheet ditutup (popup foto dibuka), ruang bawah dikecilkan agar
       foto popup tetap muas utuh di layar. */
    let bawah = sheetTerbuka() ? 260 : 20;
    if (sheetTerbuka()) {
      bawah = Math.max(bawah, Math.round(el.panel.getBoundingClientRect().height) + 16);
    }
    return {
      minWidth: 300,
      maxWidth: 320,
      autoPan: true,
      autoPanPaddingTopLeft: [20, 80],
      autoPanPaddingBottomRight: [20, bawah],
      keepInView: false
    };
  }

  /** Terapkan opsi popup terbaru pada seluruh marker */
  function perbaruiOpsiPopup() {
    const opsi = opsiPopup();
    [regWisata, regAkomodasi].forEach(function (reg) {
      reg.forEach(function (rec) {
        const p = rec.marker.getPopup();
        if (!p) return;
        p.options.minWidth = opsi.minWidth;
        p.options.maxWidth = opsi.maxWidth;
        p.options.autoPan = opsi.autoPan;
        p.options.autoPanPaddingTopLeft = opsi.autoPanPaddingTopLeft;
        p.options.autoPanPaddingBottomRight = opsi.autoPanPaddingBottomRight;
        if (p.update) p.update();
      });
    });
  }

  function buatMarkerWisata(o) {
    const meta = metaKategori.get(o.kategori) || { warna: "#2E9B5F", ikon: "bintang" };
    const marker = L.marker([o.lat, o.lng], {
      icon: L.divIcon({
        className: "wm-marker",
        html: '<div class="pin pin--w"><span class="pin__pulse"></span>' + pinWisataSVG(meta.warna, meta.ikon) + "</div>",
        iconSize: [36, 44],
        iconAnchor: [18, 43],
        tooltipAnchor: [0, -22]
      }),
      title: o.nama,
      riseOnHover: true,
      keyboard: true
    });
    marker.bindPopup("", opsiPopup());
    return marker;
  }

  function buatMarkerAkomodasi(a) {
    const marker = L.marker([a.lat, a.lng], {
      icon: L.divIcon({
        className: "wm-marker",
        html: '<div class="pin pin--akomodasi"><span class="pin__pulse"></span>' + pinAkomodasiSVG() + "</div>",
        iconSize: [26, 32],
        iconAnchor: [13, 31],
        tooltipAnchor: [0, -16]
      }),
      title: a.nama,
      riseOnHover: true,
      keyboard: true
    });
    marker.bindPopup("", opsiPopup());
    return marker;
  }

  /* ======================================================================
     5. POPUP
     ====================================================================== */

  function barisPopup(label, nilai) {
    return "<dt>" + esc(label) + "</dt><dd>" + esc(nilai) + "</dd>";
  }


  /**
   * Area foto pada popup: galeri (bisa digeser) atau placeholder.
   * Badge kategori/jenis diletakkan menimpa pojok kiri atas foto.
   */
  function fotoAreaHTML(data, badgeTeks, badgeWarna) {
    const foto = data.foto || [];
    const badge = '<span class="foto__badge" style="color:' + badgeWarna + '">' + esc(badgeTeks) + "</span>";

    if (!foto.length) {
      return (
        '<div class="foto">' +
        '<div class="foto__placeholder">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>' +
        "<span>Foto belum tersedia</span>" +
        "</div>" + badge +
        "</div>"
      );
    }

    const idx = state.galeri.get(data.id) || 0;
    let slide = "";
    foto.forEach(function (src) {
      slide +=
        '<div class="foto__slide"><img src="' + esc(src) + '" alt="Foto ' + esc(data.nama) +
        '" loading="lazy" data-foto-img="1"></div>';
    });
    let dots = "";
    let nav = "";
    if (foto.length > 1) {
      dots = '<div class="foto__dots">';
      foto.forEach(function (src, i) {
        dots += '<span class="foto__dot' + (i === idx ? " is-active" : "") + '" data-galeri-dot="' + i + '"></span>';
      });
      dots += "</div>";
      nav =
        '<button class="foto__nav foto__nav--prev" type="button" data-galeri-prev aria-label="Foto sebelumnya">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
        '<button class="foto__nav foto__nav--next" type="button" data-galeri-next aria-label="Foto berikutnya">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>';
    }

    return (
      '<div class="foto">' +
      '<div class="foto__stage" data-galeri="' + esc(data.id) + '" data-index="' + idx + '">' +
      '<div class="foto__track" style="transform:translateX(-' + idx * 100 + '%)">' + slide + "</div>" +
      nav + dots +
      "</div>" + badge +
      "</div>"
    );
  }

  /** Path thumbnail untuk daftar & hasil pencarian (null bila tanpa foto) */
  function thumbFoto(data) {
    const foto = (data && data.foto) || [];
    if (!foto.length) return null;
    return foto[0].replace(/\.jpg$/, "-thumb.jpg");
  }

  /** Markup thumbnail untuk daftar & hasil pencarian (atau placeholder) */
  function thumbHTML(data, kelas) {
    const t = thumbFoto(data);
    const isi = t
      ? '<img src="' + esc(t) + '" alt="" loading="lazy">'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
    return '<span class="' + kelas + '">' + isi + "</span>";
  }

  /** Siapkan galeri saat popup dibuka (posisi, titik, fade-in) */
  function initGaleri(elPop) {
    const g = elPop.querySelector("[data-galeri]");
    if (!g) return;
    const id = g.getAttribute("data-galeri");
    const idx = state.galeri.get(id) || 0;
    const track = g.querySelector(".foto__track");
    if (track) track.style.transform = "translateX(-" + idx * 100 + "%)";
    g.querySelectorAll(".foto__dot").forEach(function (d, i) {
      d.classList.toggle("is-active", i === idx);
    });
    g.querySelectorAll("img[data-foto-img]").forEach(function (img) {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add("is-siap");
      } else {
        img.addEventListener("load", function () {
          img.classList.add("is-siap");
          perbaruiUkuranPopup(g);
        });
        img.addEventListener("error", function () {
          const s = img.closest(".foto__slide");
          if (s) s.classList.add("is-gagal");
          perbaruiUkuranPopup(g);
        });
      }
    });
  }

  /** Indeks foto yang sedang tampil pada sebuah galeri */
  function saatIni(g) {
    const i = parseInt(g.getAttribute("data-index"), 10);
    return isNaN(i) ? 0 : i;
  }

  /** Geser galeri ke indeks tertentu (transisi halus 250 ms) */
  function geserGaleri(g, baru) {
    if (!g) return;
    const total = g.querySelectorAll(".foto__slide").length;
    if (!total) return;
    baru = ((baru % total) + total) % total;
    const id = g.getAttribute("data-galeri");
    state.galeri.set(id, baru);
    g.setAttribute("data-index", String(baru));
    const track = g.querySelector(".foto__track");
    if (track) track.style.transform = "translateX(-" + baru * 100 + "%)";
    g.querySelectorAll(".foto__dot").forEach(function (d, i) {
      d.classList.toggle("is-active", i === baru);
    });
  }

  /** Panggil popup.update() agar posisi & autoPan tetap benar setelah foto dimuat */
  function perbaruiUkuranPopup(g) {
    const popup = g && g.closest(".leaflet-popup");
    if (!popup) return;
    const instance = popup._leaflet_popup;
    if (instance && instance.update) instance.update();
  }

  /** Buka lightbox layar penuh */
  function bukaLightbox(id, index) {
    const rec = regWisata.get(id) || regAkomodasi.get(id);
    if (!rec || !rec.data.foto || !rec.data.foto.length) return;
    const data = rec.data;
    let lb = document.getElementById("lightbox");
    if (!lb) {
      lb = document.createElement("div");
      lb.id = "lightbox";
      lb.className = "lightbox";
      lb.setAttribute("role", "dialog");
      lb.setAttribute("aria-modal", "true");
      document.body.appendChild(lb);
    }
    let idx = typeof index === "number" ? index : (state.galeri.get(id) || 0);
    const total = data.foto.length;

    function render() {
      idx = ((idx % total) + total) % total;
      state.galeri.set(id, idx);
      lb.innerHTML =
        '<button class="lightbox__btn lightbox__close" type="button" data-lb-tutup aria-label="Tutup">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
        (total > 1
          ? '<button class="lightbox__btn lightbox__prev" type="button" data-lb-prev aria-label="Foto sebelumnya">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
            '<button class="lightbox__btn lightbox__next" type="button" data-lb-next aria-label="Foto berikutnya">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>'
          : "") +
        '<img class="lightbox__img" src="' + esc(data.foto[idx]) + '" alt="Foto ' + esc(data.nama) + '">' +
        '<div class="lightbox__cap">' + esc(data.nama) +
        (total > 1 ? "<small>Foto " + (idx + 1) + " dari " + total + "</small>" : "") +
        "</div>";
    }
    render();

    lb.onclick = function (e) {
      if (e.target === lb || e.target.closest("[data-lb-tutup]")) { tutupLightbox(); return; }
      if (e.target.closest("[data-lb-prev]")) { idx--; render(); return; }
      if (e.target.closest("[data-lb-next]")) { idx++; render(); return; }
    };
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyLightbox);
    function onKeyLightbox(e) {
      if (e.key === "Escape") tutupLightbox();
      else if (e.key === "ArrowLeft") { idx--; render(); }
      else if (e.key === "ArrowRight") { idx++; render(); }
    }
    lb.dataset.lbId = id;
  }

  /** Tutup lightbox */
  function tutupLightbox() {
    const lb = document.getElementById("lightbox");
    if (!lb) return;
    lb.hidden = true;
    lb.innerHTML = "";
    document.body.style.overflow = "";
  }

  function popupWisata(o, analisis) {
    const meta = metaKategori.get(o.kategori) || { warna: "#2E9B5F" };
    const row = analisis ? analisis.perWisata.filter(function (p) { return p.o.id === o.id; })[0] : null;
    const jumlah = row ? row.count : hitungDalamRadius(o, state.radius);
    const total = aktifAkomodasi().length;

    return (
      '<div class="popup">' +
      fotoAreaHTML(o, o.kategori, meta.warna) +
      '<div class="popup__isi">' +
      '<div class="popup__title">' + esc(o.nama) + "</div>" +
      '<dl class="popup__list">' +
      barisPopup("ID", o.id) +
      barisPopup("Wilayah", o.wilayah) +
      barisPopup("Koordinat", formatKoordinat(o.lat, o.lng)) +
      barisPopup("Radius buffer", formatJarak(state.radius)) +
      barisPopup("Akomodasi dalam", jumlah + " dari " + total) +
      "</dl>" +
      '<div class="popup__actions">' +
      '<button class="btn btn--ghost" type="button" data-zoom-lokasi="' + esc(o.id) + '">' +
      '<span class="lbl-long">Zoom ke lokasi</span><span class="lbl-short">Zoom</span></button>' +
      '<a class="btn btn--primary" target="_blank" rel="noopener noreferrer" ' +
      'href="https://www.google.com/maps?q=' + o.lat + "," + o.lng + '">' +
      '<span class="lbl-long">Google Maps</span><span class="lbl-short">Google Maps</span></a>' +
      "</div></div></div>"
    );
  }

  function popupAkomodasi(a, analisis) {
    const meta = metaJenis.get(a.jenis) || { singkat: "" };
    const item = analisis ? analisis.items.filter(function (i) { return i.a.id === a.id; })[0] : null;
    const terdekat = item ? item.nearest : null;

    let isi = "";
    isi += barisPopup("ID", a.id);
    isi += barisPopup("Jenis", a.jenis);
    isi += barisPopup("Wilayah", a.wilayah);
    isi += barisPopup("Koordinat", formatKoordinat(a.lat, a.lng));
    isi += barisPopup("Wisata terdekat", terdekat ? terdekat.o.nama : "—");
    isi += barisPopup("Jarak", terdekat ? formatJarak(terdekat.d) : "—");
    if (item) isi += barisPopup("Status", item.inside ? "Di dalam buffer" : "Di luar buffer");

    return (
      '<div class="popup">' +
      fotoAreaHTML(a, meta.singkat || "AKM", "#2563EB") +
      '<div class="popup__isi">' +
      '<div class="popup__title">' + esc(a.nama) + "</div>" +
      '<dl class="popup__list">' + isi + "</dl>" +
      '<div class="popup__actions">' +
      '<button class="btn btn--ghost" type="button" data-zoom-lokasi="' + esc(a.id) + '">' +
      '<span class="lbl-long">Zoom ke lokasi</span><span class="lbl-short">Zoom</span></button>' +
      '<a class="btn btn--primary" target="_blank" rel="noopener noreferrer" ' +
      'href="https://www.google.com/maps?q=' + a.lat + "," + a.lng + '">' +
      '<span class="lbl-long">Google Maps</span><span class="lbl-short">Google Maps</span></a>' +
      "</div></div></div>"
    );
  }

  /**
   * Geser peta seketika bila popup berada di luar area yang diizinkan.
   * Leaflet memakai panBy beranimasi, sehingga bila tab tidak aktif
   * pergeserannya tidak berjalan; langkah ini menjamin popup selalu utuh.
   */
  function sesuaikanPopup(marker) {
    const popup = marker.getPopup();
    if (!popup || !map) return;
    const elPop = popup.getElement();
    if (!elPop) return;
    const opsi = opsiPopup();
    const padTL = opsi.autoPanPaddingTopLeft;
    const padBR = opsi.autoPanPaddingBottomRight;
    const kotakPeta = map.getContainer().getBoundingClientRect();
    const kotak = elPop.getBoundingClientRect();

    const atas = kotak.top - kotakPeta.top;
    const bawah = kotak.bottom - kotakPeta.top;
    const kiri = kotak.left - kotakPeta.left;
    const kanan = kotak.right - kotakPeta.left;

    let dx = 0;
    let dy = 0;
    if (atas < padTL[1]) dy = atas - padTL[1];
    else if (bawah > kotakPeta.height - padBR[1]) dy = bawah - (kotakPeta.height - padBR[1]);
    if (kiri < padTL[0]) dx = kiri - padTL[0];
    else if (kanan > kotakPeta.width - padBR[0]) dx = kanan - (kotakPeta.width - padBR[0]);

    if (dx || dy) map.panBy([dx, dy], { animate: false });
  }

  /**
   * Bila dua tombol popup tidak muat dalam satu baris, label panjang
   * ("Zoom ke lokasi") diganti label pendek ("Zoom").
   */
  function rapikanTombolPopup(elPop) {
    const wadah = elPop.querySelector(".popup__actions");
    if (!wadah) return;
    const tombol = wadah.querySelectorAll(".btn");
    tombol.forEach(function (b) { b.classList.remove("btn--short"); });
    if (wadah.scrollWidth > wadah.clientWidth + 1) {
      tombol.forEach(function (b) { b.classList.add("btn--short"); });
    }
  }

  /* ======================================================================
     6. SELEKTOR DATA AKTIF
     ====================================================================== */

  function aktifWisata() {
    return objekWisata.filter(function (o) { return state.filterWisata.has(o.kategori); });
  }

  function aktifAkomodasi() {
    return akomodasi.filter(function (a) { return state.filterAkomodasi.has(a.jenis); });
  }

  function targetBuffer() {
    if (state.bufferTarget === "all") return aktifWisata();
    const o = objekWisata.filter(function (x) { return x.id === state.bufferTarget; })[0];
    return o ? [o] : [];
  }

  function hitungDalamRadius(objek, radius) {
    let n = 0;
    aktifAkomodasi().forEach(function (a) {
      if (haversine(objek.lat, objek.lng, a.lat, a.lng) <= radius) n++;
    });
    return n;
  }

  /* ======================================================================
     7. ANALISIS BUFFER
     ====================================================================== */

  function analisisBuffer() {
    const targets = targetBuffer();
    const radius = state.radius;
    const akoms = aktifAkomodasi();

    const items = akoms.map(function (a) {
      let terdekat = null;
      const daftarDalam = [];
      targets.forEach(function (t) {
        const d = haversine(a.lat, a.lng, t.lat, t.lng);
        if (!terdekat || d < terdekat.d) terdekat = { o: t, d: d };
        if (d <= radius) daftarDalam.push({ o: t, d: d });
      });
      return { a: a, inside: daftarDalam.length > 0, nearest: terdekat, insideList: daftarDalam };
    });

    const perWisata = targets.map(function (t) {
      const list = akoms
        .map(function (a) { return { a: a, d: haversine(a.lat, a.lng, t.lat, t.lng) }; })
        .sort(function (x, y) { return x.d - y.d; });
      const count = list.filter(function (x) { return x.d <= radius; }).length;
      return { o: t, count: count, nearest: list.length ? list[0] : null };
    });

    const inside = items.filter(function (i) { return i.inside; }).length;
    const total = items.length;

    return {
      targets: targets,
      items: items,
      perWisata: perWisata,
      radius: radius,
      total: total,
      inside: inside,
      outside: total - inside,
      percent: total ? Math.round((inside / total) * 100) : 0
    };
  }

  /** Gambar / sesuaikan lingkaran buffer dengan animasi pertumbuhan */
  function gambarBuffer(analisis, cepat) {
    const durasi = cepat ? 140 : 340;

    /* Buffer hanya digambar ketika marker tampil (bukan pada state overview) */
    if (!modeLokasi) {
      circlesBuffer.forEach(function (c) { c.remove(); });
      circlesBuffer.clear();
      return;
    }

    /* Lingkaran yang tidak lagi dipakai */
    circlesBuffer.forEach(function (circle, id) {
      if (!analisis.targets.some(function (t) { return t.id === id; })) {
        circlesBuffer.delete(id);
        circle.remove();
      }
    });

    if (!state.bufferOn) {
      /* Lingkaran dipindahkan ke daftar yang sedang memudar agar
         tidak bentrok dengan lingkaran baru saat buffer dinyalakan lagi. */
      const cible = Array.from(circlesBuffer.values());
      circlesBuffer.clear();
      circlesFading = circlesFading.concat(cible);
      cible.forEach(function (c) {
        tween(200, function (e) {
          c.setStyle({ opacity: 0.6 * (1 - e), fillOpacity: 0.08 * (1 - e) });
        }, function () {
          c.remove();
          circlesFading = circlesFading.filter(function (x) { return x !== c; });
        });
      });
      return;
    }

    /* Buang sisa lingkaran yang masih memudar */
    circlesFading.forEach(function (c) { c.remove(); });
    circlesFading = [];

    analisis.targets.forEach(function (t) {
      const meta = metaKategori.get(t.kategori) || { warna: "#2E9B5F" };
      let circle = circlesBuffer.get(t.id);
      const ke = state.radius;
      const dari = circle ? circle.getRadius() : 0;

      if (!circle) {
        circle = L.circle([t.lat, t.lng], {
          radius: 0,
          color: meta.warna,
          weight: 1.5,
          opacity: 0,
          fillColor: meta.warna,
          fillOpacity: 0,
          interactive: false,
          bubblingMouseEvents: false
        }).addTo(map);
        circlesBuffer.set(t.id, circle);
      } else {
        circle.setStyle({ color: meta.warna, fillColor: meta.warna });
        circle.setLatLng([t.lat, t.lng]);
      }

      /* Nilai akhir langsung dipasang agar buffer tetap tampil utuh
         walau animasi tidak berjalan. */
      circle.setRadius(ke);
      circle.setStyle({ opacity: 0.6, fillOpacity: 0.08 });

      tween(durasi, function (e) {
        circle.setRadius(dari + (ke - dari) * e);
        circle.setStyle({ opacity: 0.6 * e, fillOpacity: 0.08 * e });
      }, function () {
        circle.setRadius(ke);
        circle.setStyle({ opacity: 0.6, fillOpacity: 0.08 });
      });
    });
  }

  /* ======================================================================
     8. TAMPILAN PETA
     ====================================================================== */

  /** Tambah/hapus marker sesuai filter (grup cluster tetap di peta) */
  function terapkanVisibilitas() {
    /* Pada state overview grup cluster dikosongkan: hanya batas yang tampil */
    if (!modeLokasi) {
      clusterWisata.clearLayers();
      clusterAkomodasi.clearLayers();
      return;
    }
    objekWisata.forEach(function (o) {
      const rec = regWisata.get(o.id);
      if (!rec) return;
      const aktif = state.filterWisata.has(o.kategori);
      const ada = clusterWisata.getLayers().indexOf(rec.marker) !== -1;
      if (aktif && !ada) clusterWisata.addLayer(rec.marker);
      if (!aktif && ada) clusterWisata.removeLayer(rec.marker);
    });
    akomodasi.forEach(function (a) {
      const rec = regAkomodasi.get(a.id);
      if (!rec) return;
      const aktif = state.filterAkomodasi.has(a.jenis);
      const ada = clusterAkomodasi.getLayers().indexOf(rec.marker) !== -1;
      if (aktif && !ada) clusterAkomodasi.addLayer(rec.marker);
      if (!aktif && ada) clusterAkomodasi.removeLayer(rec.marker);
    });
  }

  /** Redupkan akomodasi di luar buffer */
  function terapkanGayaMarker(analisis) {
    regAkomodasi.forEach(function (rec, id) {
      const item = analisis ? analisis.items.filter(function (i) { return i.a.id === id; })[0] : null;
      const redup = !!(state.bufferOn && item && !item.inside);
      rec.marker.setOpacity(redup ? 0.45 : 1);
    });
    terapkanGayaPin();
  }

  function perbaruiPopup(analisis) {
    regWisata.forEach(function (rec) {
      rec.marker.setPopupContent(popupWisata(rec.data, analisis));
    });
    regAkomodasi.forEach(function (rec) {
      rec.marker.setPopupContent(popupAkomodasi(rec.data, analisis));
    });
  }

  /* ======================================================================
     9. RENDER
     ====================================================================== */

  function renderStatistik() {
    const w = aktifWisata();
    const a = aktifAkomodasi();
    const desa = new Set();
    w.forEach(function (o) { desa.add(o.wilayah); });
    a.forEach(function (x) { desa.add(x.wilayah); });

    hitungNaik(el.stats.wisata, w.length, 500);
    hitungNaik(el.stats.akomodasi, a.length, 500);
    hitungNaik(el.stats.desa, desa.size, 500);
  }

  function renderFilter() {
    el.filterWisata.innerHTML = KATEGORI_WISATA.map(function (k) {
      const n = objekWisata.filter(function (o) { return o.kategori === k.nama; }).length;
      return (
        '<label class="filterrow">' +
        '<input type="checkbox" value="' + esc(k.nama) + '"' + (state.filterWisata.has(k.nama) ? " checked" : "") + " />" +
        '<span class="filterrow__box">' + svgIcon("centang") + "</span>" +
        '<span class="filterrow__dot" style="background:' + k.warna + '"></span>' +
        '<span class="filterrow__name">' + esc(k.nama) + "</span>" +
        '<span class="filterrow__count">' + n + "</span>" +
        "</label>"
      );
    }).join("");

    el.filterAkomodasi.innerHTML = JENIS_AKOMODASI.map(function (j) {
      const n = akomodasi.filter(function (a) { return a.jenis === j.nama; }).length;
      return (
        '<label class="filterrow">' +
        '<input type="checkbox" value="' + esc(j.nama) + '"' + (state.filterAkomodasi.has(j.nama) ? " checked" : "") + " />" +
        '<span class="filterrow__box">' + svgIcon("centang") + "</span>" +
        '<span class="filterrow__dot filterrow__dot--sq" style="background:' + j.warna + '"></span>' +
        '<span class="filterrow__name">' + esc(j.nama) + "</span>" +
        '<span class="filterrow__count">' + n + "</span>" +
        "</label>"
      );
    }).join("");
  }

  function svgIcon(nama) {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[nama] || "") + "</svg>"
    );
  }

  function renderLegenda() {
    const wAktif = aktifWisata();
    const aAktif = aktifAkomodasi();
    let html = "";

    html += '<div class="legend__group"><span class="legend__label">Objek wisata</span>';
    KATEGORI_WISATA.forEach(function (k) {
      const n = wAktif.filter(function (o) { return o.kategori === k.nama; }).length;
      html +=
        '<div class="legend__row"><span class="legend__dot" style="background:' + k.warna + '"></span>' +
        "<span>" + esc(k.nama) + '</span><span class="legend__count">' + n + "</span></div>";
    });
    html += "</div>";

    html += '<div class="legend__group"><span class="legend__label">Akomodasi</span>' +
      '<div class="legend__row"><span class="legend__dot legend__dot--sq" style="background:#2563EB"></span>' +
      "<span>Semua jenis</span><span class=\"legend__count\">" + aAktif.length + "</span></div></div>";

    if (state.bufferOn) {
      html += '<div class="legend__group"><span class="legend__label">Buffer (' + formatJarak(state.radius) + ")</span>" +
        '<div class="legend__row"><span class="legend__ring" style="background:rgba(15,95,74,.08);border:1.5px solid rgba(15,95,74,.6)"></span><span>Area buffer</span></div>' +
        '<div class="legend__row"><span class="legend__dot" style="background:#0F5F4A"></span><span>Di dalam buffer</span></div>' +
        '<div class="legend__row"><span class="legend__dot" style="background:#9AA8A3"></span><span>Di luar buffer</span></div>' +
        "</div>";
    }

    /* Batas wilayah */
    if (BATAS_ABIANSEMAL) {
      html += '<div class="legend__group"><span class="legend__label">Wilayah</span>' +
        '<div class="legend__row"><span class="legend__swatch-batas"></span><span>Batas Kecamatan Abiansemal</span></div>' +
        "</div>";
    }

    el.legendBody.innerHTML = html;
  }

  function renderDaftar() {
    const w = aktifWisata();
    const a = aktifAkomodasi();

    if (!w.length && !a.length) {
      el.daftarList.innerHTML =
        '<div class="empty">' + svgIcon("kosong") +
        "<span>Tidak ada lokasi yang sesuai filter.</span></div>";
      el.daftarHint.textContent = "";
      return;
    }

    let html = "";
    let i = 0;
    if (w.length) {
      html += '<div class="loclist">';
      w.forEach(function (o) {
        html +=
          '<button class="locrow" type="button" data-lokasi="' + esc(o.id) + '" style="animation-delay:' + (i++ * 24) + 'ms">' +
          thumbHTML(o, "locrow__thumb") +
          '<span class="locrow__body">' +
          '<span class="locrow__name">' + esc(o.nama) + "</span>" +
          '<span class="locrow__meta">' + esc(o.kategori) + " &middot; " + esc(o.wilayah) + "</span>" +
          "</span>" +
          '<span class="locrow__aside">' + esc(o.id) + "</span>" +
          "</button>";
      });
      html += "</div>";
    }
    if (a.length) {
      html += '<div class="loclist">';
      a.forEach(function (x) {
        html +=
          '<button class="locrow" type="button" data-lokasi="' + esc(x.id) + '" style="animation-delay:' + (i++ * 24) + 'ms">' +
          thumbHTML(x, "locrow__thumb") +
          '<span class="locrow__body">' +
          '<span class="locrow__name">' + esc(x.nama) + "</span>" +
          '<span class="locrow__meta">' + esc(x.jenis) + " &middot; " + esc(x.wilayah) + "</span>" +
          "</span>" +
          '<span class="locrow__aside">' + esc(x.id) + "</span>" +
          "</button>";
      });
      html += "</div>";
    }

    el.daftarList.innerHTML = html;
    el.daftarHint.textContent = (w.length + a.length) + " lokasi sesuai filter aktif.";
  }

  function renderPanelBuffer(analisis) {
    if (!analisis.total) {
      el.bufferSummary.innerHTML = "Tidak ada akomodasi pada filter ini.";
      el.bufferBar.style.width = "0%";
    } else {
      el.bufferSummary.innerHTML =
        '<b data-to="' + analisis.inside + '">' + analisis.inside + "</b> dari " +
        '<b data-to="' + analisis.total + '">' + analisis.total + "</b> akomodasi berada di dalam buffer " +
        "(<b data-to=\"" + analisis.percent + "\">" + analisis.percent + "</b>%)";
      el.bufferBar.style.width = analisis.percent + "%";
      hitungNaikSemua(el.bufferSummary, 500);
    }

    if (!analisis.perWisata.length) {
      el.bufferTableBody.innerHTML =
        '<tr><td colspan="3"><div class="empty">' + svgIcon("kosong") +
        "<span>Tidak ada objek wisata aktif untuk dianalisis.</span></div></td></tr>";
    } else {
      el.bufferTableBody.innerHTML = analisis.perWisata.map(function (p) {
        const meta = metaKategori.get(p.o.kategori) || { warna: "#2E9B5F" };
        const aktif = state.activeId === p.o.id ? " is-active" : "";
        const dekat = p.nearest
          ? "<span>" + esc(p.nearest.a.nama) + '</span><span class="cell-sub">' + formatJarak(p.nearest.d) + "</span>"
          : '<span class="cell-sub">—</span>';
        return (
          '<tr class="' + aktif.trim() + '" data-lokasi="' + esc(p.o.id) + '" tabindex="0" role="button">' +
          '<td><span class="cell-name"><span class="cell-name__dot" style="background:' + meta.warna + '"></span>' +
          "<span>" + esc(p.o.nama) + "</span></span></td>" +
          '<td class="cell-count">' + p.count + "</td>" +
          "<td>" + dekat + "</td></tr>"
        );
      }).join("");
    }

    const luar = analisis.items.filter(function (i) { return !i.inside; });
    if (!analisis.total) {
      el.outsideList.innerHTML =
        '<div class="empty">' + svgIcon("kosong") + "<span>Tidak ada akomodasi pada filter ini.</span></div>";
    } else if (!luar.length) {
      el.outsideList.innerHTML =
        '<div class="empty">' + svgIcon("centang") + "<span>Seluruh akomodasi berada di dalam buffer.</span></div>";
    } else {
      let i = 0;
      el.outsideList.innerHTML =
        '<div class="loclist">' +
        luar.map(function (x) {
          return (
            '<button class="locrow" type="button" data-lokasi="' + esc(x.a.id) + '" style="animation-delay:' + (i++ * 24) + 'ms">' +
            '<span class="locrow__dot locrow__dot--sq" style="background:#2563EB"></span>' +
            '<span class="locrow__body">' +
            '<span class="locrow__name">' + esc(x.a.nama) + "</span>" +
            '<span class="locrow__meta">' + esc(x.a.wilayah) + "</span>" +
            "</span>" +
            '<span class="locrow__aside">' + (x.nearest ? formatJarak(x.nearest.d) : "—") + "</span>" +
            "</button>"
          );
        }).join("") +
        "</div>";
    }
  }

  /* ======================================================================
     10. CSV
     ====================================================================== */

  function csvCell(value) {
    const s = value === null || value === undefined ? "" : String(value);
    if (/[",;\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function susunCSV(analisis) {
    const head = ["ID Akomodasi", "Nama", "Jenis", "Objek Wisata Terdekat", "Jarak (m)", "Status"];
    const rows = analisis.items.map(function (i) {
      return [
        i.a.id, i.a.nama, i.a.jenis,
        i.nearest ? i.nearest.o.nama : "-",
        i.nearest ? Math.round(i.nearest.d) : "",
        i.inside ? "Di dalam buffer" : "Di luar buffer"
      ];
    });
    return [head].concat(rows)
      .map(function (r) { return r.map(csvCell).join(","); })
      .join("\r\n");
  }

  function unduhCSV() {
    const analisis = analisisBuffer();
    const isi = "﻿" + susunCSV(analisis);
    const blob = new Blob([isi], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "analisis-buffer-abiansemal-" + state.radius + "m.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast("CSV diunduh: " + analisis.items.length + " baris");
  }

  /* ======================================================================
     11. PENCARIAN
     ====================================================================== */

  function cocok(teks, query) {
    return String(teks).toLowerCase().indexOf(query) !== -1;
  }

  function jalankanPencarian(query) {
    const q = query.trim().toLowerCase();
    el.searchClear.hidden = !q;

    if (!q) {
      el.searchResults.hidden = true;
      el.searchResults.innerHTML = "";
      el.searchInput.setAttribute("aria-expanded", "false");
      return;
    }

    const w = objekWisata.filter(function (o) {
      return cocok(o.nama, q) || cocok(o.wilayah, q) || cocok(o.kategori, q) || cocok(o.id, q);
    });
    const a = akomodasi.filter(function (x) {
      return cocok(x.nama, q) || cocok(x.wilayah, q) || cocok(x.jenis, q) || cocok(x.id, q);
    });

    if (!w.length && !a.length) {
      el.searchResults.innerHTML =
        '<div class="empty">' + svgIcon("kosong") + "<span>Tidak ditemukan</span></div>";
      el.searchResults.hidden = false;
      el.searchInput.setAttribute("aria-expanded", "true");
      return;
    }

    let html = "";
    let i = 0;
    if (w.length) {
      html += '<div class="searchresults__group">Objek wisata (' + w.length + ")</div>";
      w.forEach(function (o) {
        html +=
          '<button class="searchresults__item" type="button" role="option" data-lokasi="' + esc(o.id) + '" style="animation-delay:' + (i++ * 24) + 'ms">' +
          thumbHTML(o, "searchresults__thumb") +
          '<span class="searchresults__text">' +
          '<span class="searchresults__name">' + esc(o.nama) + "</span>" +
          '<span class="searchresults__meta">' + esc(o.kategori) + " &middot; " + esc(o.wilayah) + "</span>" +
          "</span></button>";
      });
    }
    if (a.length) {
      html += '<div class="searchresults__group">Akomodasi (' + a.length + ")</div>";
      a.forEach(function (x) {
        html +=
          '<button class="searchresults__item" type="button" role="option" data-lokasi="' + esc(x.id) + '" style="animation-delay:' + (i++ * 24) + 'ms">' +
          thumbHTML(x, "searchresults__thumb") +
          '<span class="searchresults__text">' +
          '<span class="searchresults__name">' + esc(x.nama) + "</span>" +
          '<span class="searchresults__meta">' + esc(x.jenis) + " &middot; " + esc(x.wilayah) + "</span>" +
          "</span></button>";
      });
    }
    el.searchResults.innerHTML = html;
    el.searchResults.hidden = false;
    el.searchInput.setAttribute("aria-expanded", "true");
  }

  /* ======================================================================
     12. FOKUS LOKASI
     ====================================================================== */

  function pastikanTerlihat(data) {
    if (data.kategori && !state.filterWisata.has(data.kategori)) {
      state.filterWisata.add(data.kategori);
      renderFilter();
      toast('Filter "' + data.kategori + '" diaktifkan');
      return true;
    }
    if (data.jenis && !state.filterAkomodasi.has(data.jenis)) {
      state.filterAkomodasi.add(data.jenis);
      renderFilter();
      toast('Filter "' + data.jenis + '" diaktifkan');
      return true;
    }
    return false;
  }

  function fokusLokasi(id) {
    const rec = regWisata.get(id) || regAkomodasi.get(id);
    if (!rec) return;
    const data = rec.data;

    if (pastikanTerlihat(data)) segarkanSemua();

    state.activeId = id;
    state.selectedId = id;
    segarkanSemua();
    tandaiAktif(id);

    const targetZoom = Math.max(map.getZoom(), 16);
    /* Geser tujuan agar marker berada di tengah area peta yang terlihat,
       bukan di tengah layar yang tertutup panel kiri / bottom sheet. */
    map.flyTo(posisiTerlihat(data.lat, data.lng, targetZoom), targetZoom, {
      duration: 0.9,
      easeLinearity: 0.2
    });

    let sudahBuka = false;
    const bukaPopup = function () {
      if (sudahBuka) return;
      sudahBuka = true;
      rec.marker.openPopup();
      window.setTimeout(function () { sesuaikanPopup(rec.marker); }, 60);
    };
    map.once("moveend", bukaPopup);
    window.setTimeout(bukaPopup, 1300);

    /* Di mobile, sheet ditutup agar peta & foto popup tampil penuh */
    if (isMobile()) setSheet("closed");
  }

  /**
   * Menghitung titik pusat tampilan yang terlihat: pada desktop digeser ke
   * kanan panel kiri, pada mobile digeser ke atas bottom sheet.
   */
  function posisiTerlihat(lat, lng, zoom) {
    let geserX = 0;
    let geserY = 0;

    if (isMobile()) {
      /* Bottom sheet menutupi bagian bawah: geser ke tengah area atas */
      if (sheetTerbuka()) geserY = -el.panel.getBoundingClientRect().height / 2;
    } else {
      /* Panel kiri menutupi sisi kiri: geser ke tengah area kanan */
      const collapsed = el.app.classList.contains("panel-collapsed");
      const mapKiri = map.getContainer().getBoundingClientRect().left;
      const lebarPanel = collapsed ? 0 : el.panel.getBoundingClientRect().right - mapKiri;
      geserX = lebarPanel / 2;
    }

    const titik = map.project([lat, lng], zoom);
    return map.unproject(L.point(titik.x - geserX, titik.y - geserY), zoom);
  }

  function tandaiAktif(id) {
    document.querySelectorAll(".locrow.is-active, .searchresults__item.is-active").forEach(function (n) {
      n.classList.remove("is-active");
    });
    if (!id) return;
    const target = document.querySelector('[data-lokasi="' + id + '"]');
    if (target) {
      target.classList.add("is-active");
      if (typeof target.scrollIntoView === "function") {
        target.scrollIntoView({ block: "nearest" });
      }
    }
  }

  /* ======================================================================
     13. REFRESH
     ====================================================================== */

  function segarkanSemua(cepat) {
    if (state.bufferTarget !== "all") {
      const o = objekWisata.filter(function (x) { return x.id === state.bufferTarget; })[0];
      if (o && !state.filterWisata.has(o.kategori)) {
        state.bufferTarget = "all";
        el.bufferTarget.value = "all";
      }
    }

    terapkanVisibilitas();
    const analisis = analisisBuffer();
    gambarBuffer(analisis, cepat);
    terapkanGayaMarker(analisis);
    perbaruiPopup(analisis);
    renderStatistik();
    renderDaftar();
    renderPanelBuffer(analisis);
    renderLegenda();
  }

  /* ======================================================================
     14. NAVIGASI: TAB, PANEL, BOTTOM SHEET
     ====================================================================== */

  function aktifkanTab(nama) {
    document.querySelectorAll(".tab").forEach(function (btn) {
      const on = btn.dataset.tab === nama;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll(".tabpanel").forEach(function (p) {
      const on = p.id === "panel-" + nama;
      p.classList.toggle("is-active", on);
      p.hidden = !on;
    });
    geserIndikatorTab();
  }

  /** Geser garis bawah indikator tab */
  function geserIndikatorTab() {
    const aktif = el.tabbar.querySelector(".tab.is-active");
    if (!aktif || !el.tabIndicator) return;
    el.tabIndicator.style.width = aktif.offsetWidth + "px";
    el.tabIndicator.style.transform = "translateX(" + aktif.offsetLeft + "px)";
  }

  function isMobile() {
    return window.matchMedia("(max-width: 767.98px)").matches;
  }

  /** Lipat / buka panel samping */
  function togglePanel() {
    const collapsed = el.app.classList.toggle("panel-collapsed");
    el.collapsePanel.setAttribute("aria-label", collapsed ? "Tampilkan panel" : "Sembunyikan panel");
    window.setTimeout(function () {
      if (map) map.invalidateSize();
      posisikanKanan();
    }, 400);
  }

  /** Apakah bottom sheet dalam keadaan terbuka (bukan tertutup)? */
  function sheetTerbuka() {
    return !el.panel.classList.contains("is-sheet-collapsed");
  }

  /** Posisi bottom sheet: closed | half | full */
  function setSheet(pos) {    state.sheet = pos;
    el.panel.classList.toggle("sheet-closed", pos === "closed");
    el.panel.classList.toggle("sheet-half", pos === "half");
    el.panel.classList.toggle("sheet-full", pos === "full");
    if (el.sheetFab) el.sheetFab.style.display = pos === "closed" ? "grid" : "none";
    /* Kartu petunjuk mengikuti tinggi sheet (mobile) */
    if (el.hintCard) el.hintCard.classList.toggle("is-sheet-closed", pos === "closed");
    /* Padding autoPan mengikuti tinggi sheet terbaru */
    window.setTimeout(function () {
      perbaruiOpsiPopup();
      if (map) map.invalidateSize();
    }, 240);
  }

  function sheetHeights() {
    const vh = window.innerHeight || 700;
    return { closed: 0, half: Math.round(vh * 0.52), full: Math.round(vh * 0.88) };
  }

  /* ======================================================================
     15. INISIALISASI
     ====================================================================== */

  function initPeta() {
    map = L.map(el.map, {
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true
    });

    L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);
    /* Atribusi pindah ke kiri bawah agar sudut kanan bawah bebas untuk
       pemilih peta dasar dan legenda. */
    if (map.attributionControl && map.attributionControl.setPosition) {
      map.attributionControl.setPosition("bottomleft");
    }

    clusterWisata = L.markerClusterGroup({
      iconCreateFunction: iconCluster(),
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 17,
      maxClusterRadius: 44,
      zoomToBoundsOnClick: false,
      animate: true,
      animateAddingMarkers: true
    }).addTo(map);

    clusterAkomodasi = L.markerClusterGroup({
      iconCreateFunction: iconCluster(),
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 17,
      maxClusterRadius: 44,
      zoomToBoundsOnClick: false,
      animate: true,
      animateAddingMarkers: true
    }).addTo(map);

    /* Klik cluster = zoom masuk dengan animasi halus */
    [clusterWisata, clusterAkomodasi].forEach(function (grup) {
      grup.on("clusterclick", function (e) {
        const bounds = e.layer.getBounds();
        map.flyToBounds(bounds.pad(0.18), {
          padding: [90, 90],
          duration: 0.7,
          easeLinearity: 0.25,
          maxZoom: 17
        });
      });
    });

    setBaseLayer(state.baseLayer, true);
  }

  function initMarker() {
    objekWisata.forEach(function (o, i) {
      const marker = buatMarkerWisata(o, i);
      regWisata.set(o.id, { marker: marker, data: o });
      pasangMarker(regWisata.get(o.id), "wisata", i);
      clusterWisata.addLayer(marker);
    });
    akomodasi.forEach(function (a, i) {
      const marker = buatMarkerAkomodasi(a, i);
      regAkomodasi.set(a.id, { marker: marker, data: a });
      pasangMarker(regAkomodasi.get(a.id), "akomodasi", i);
      clusterAkomodasi.addLayer(marker);
    });
  }

  function initEvent() {
    /* --- Pencarian --- */
    el.searchInput.addEventListener("input", function () { jalankanPencarian(this.value); });
    el.searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        this.value = "";
        jalankanPencarian("");
        this.blur();
      }
    });
    el.searchClear.addEventListener("click", function () {
      el.searchInput.value = "";
      jalankanPencarian("");
      el.searchInput.focus();
    });
    el.searchResults.addEventListener("click", function (e) {
      const item = e.target.closest("[data-lokasi]");
      if (!item) return;
      jalankanPencarian(el.searchInput.value);
      fokusLokasi(item.dataset.lokasi);
    });
    document.addEventListener("click", function (e) {
      if (!el.searchResults.contains(e.target) && e.target !== el.searchInput) {
        el.searchResults.hidden = true;
        el.searchInput.setAttribute("aria-expanded", "false");
      }
    });

    /* --- Filter --- */
    el.filterWisata.addEventListener("change", function (e) {
      if (!e.target.matches("input[type=checkbox]")) return;
      if (e.target.checked) state.filterWisata.add(e.target.value);
      else state.filterWisata.delete(e.target.value);
      segarkanSemua();
    });
    el.filterAkomodasi.addEventListener("change", function (e) {
      if (!e.target.matches("input[type=checkbox]")) return;
      if (e.target.checked) state.filterAkomodasi.add(e.target.value);
      else state.filterAkomodasi.delete(e.target.value);
      segarkanSemua();
    });
    document.querySelectorAll("[data-filter-action]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const grup = this.dataset.group;
        const semua = grup === "wisata"
          ? KATEGORI_WISATA.map(function (k) { return k.nama; })
          : JENIS_AKOMODASI.map(function (j) { return j.nama; });
        const set = grup === "wisata" ? state.filterWisata : state.filterAkomodasi;
        set.clear();
        if (this.dataset.filterAction === "all") semua.forEach(function (n) { set.add(n); });
        renderFilter();
        segarkanSemua();
      });
    });

    /* --- Tab --- */
    el.tabbar.querySelectorAll(".tab").forEach(function (btn) {
      btn.addEventListener("click", function () { aktifkanTab(this.dataset.tab); });
    });
    el.tabbar.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const tabs = Array.prototype.slice.call(el.tabbar.querySelectorAll(".tab"));
      const i = tabs.indexOf(document.activeElement);
      if (i === -1) return;
      e.preventDefault();
      const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      aktifkanTab(next.dataset.tab);
    });

    /* --- Buffer --- */
    el.bufferToggle.addEventListener("change", function () {
      state.bufferOn = this.checked;
      segarkanSemua();
    });
    el.radiusRange.addEventListener("input", function () {
      state.radius = parseInt(this.value, 10);
      el.radiusValue.textContent = formatJarak(state.radius);
      posisiBubble();
      segarkanSemua(true);
    });
    el.bufferTarget.addEventListener("change", function () {
      state.bufferTarget = this.value;
      segarkanSemua();
    });
    el.downloadCsv.addEventListener("click", unduhCSV);

    /* --- Delegasi klik item daftar & tabel --- */
    el.panels.addEventListener("click", function (e) {
      if (e.target.closest("#searchResults")) return;
      const item = e.target.closest("[data-lokasi]");
      if (!item) return;
      fokusLokasi(item.dataset.lokasi);
    });
    el.bufferTableBody.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      const row = e.target.closest("tr[data-lokasi]");
      if (!row) return;
      e.preventDefault();
      fokusLokasi(row.dataset.lokasi);
    });

    /* --- Legenda --- */
    el.legendToggle.addEventListener("click", function () {
      const collapsed = el.legend.classList.toggle("is-collapsed");
      this.setAttribute("aria-expanded", collapsed ? "false" : "true");
    });

    /* --- Peta dasar --- */
    el.basemap.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-layer]");
      if (!btn) return;
      setBaseLayer(btn.dataset.layer);
    });

    /* --- Kontrol peta --- */
    el.zoomIn.addEventListener("click", function () { map.zoomIn(); });
    el.zoomOut.addEventListener("click", function () { map.zoomOut(); });
    el.resetView.addEventListener("click", resetTampilan);
    el.map.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-zoom-lokasi]");
      if (!btn) return;
      fokusLokasi(btn.dataset.zoomLokasi);
    });

    /* --- Panel --- */
    el.collapsePanel.addEventListener("click", togglePanel);
    el.reopenPanel.addEventListener("click", togglePanel);

    /* --- State overview: zoom menentukan batas atau marker --- */
    map.on("zoomend", function () {
      perbaruiTampilanOverview();
    });

    /* --- Tombol "Tampilkan semua lokasi" --- */
    if (el.showAllBtn) {
      el.showAllBtn.addEventListener("click", function () {
        if (layerBatas) {
          map.flyToBounds(layerBatas.getBounds(), {
            paddingTopLeft: [isMobile() ? 16 : 420, 40],
            paddingBottomRight: [40, 120],
            maxZoom: MARKER_MIN_ZOOM,
            duration: 0.8
          });
        } else {
          map.flyTo([-8.49, 115.21], MARKER_MIN_ZOOM, { duration: 0.8 });
        }
      });
    }

    /* --- Popup: rapikan tombol bila ruang tidak cukup --- */
    map.on("popupopen", function (e) {
      const elPop = e.popup && e.popup.getElement();
      if (elPop) {
        rapikanTombolPopup(elPop);
        initGaleri(elPop);
      }
      const perbaiki = function () {
        if (e.popup && e.popup._source) sesuaikanPopup(e.popup._source);
      };
      if (isMobile() && sheetTerbuka()) {
        /* Tutup bottom sheet agar foto popup tampil penuh */
        setSheet("closed");
        window.setTimeout(function () { perbaruiOpsiPopup(); perbaiki(); }, 260);
      } else {
        window.setTimeout(perbaiki, 40);
      }
    });

    /* --- Galeri foto: panah, titik, klik foto (lightbox), geser (swipe) --- */
    el.map.addEventListener("click", function (e) {
      const g = e.target.closest("[data-galeri]");
      if (!g) return;
      if (e.target.closest("[data-galeri-prev]")) { geserGaleri(g, saatIni(g) - 1); return; }
      if (e.target.closest("[data-galeri-next]")) { geserGaleri(g, saatIni(g) + 1); return; }
      const dot = e.target.closest("[data-galeri-dot]");
      if (dot) { geserGaleri(g, parseInt(dot.getAttribute("data-galeri-dot"), 10)); return; }
      if (e.target.matches("img[data-foto-img]")) {
        bukaLightbox(g.getAttribute("data-galeri"), saatIni(g));
      }
    });

    /* Geser foto dengan sentuh (mobile) */
    let sentuhX = null;
    el.map.addEventListener("touchstart", function (e) {
      const g = e.target.closest("[data-galeri]");
      if (g && e.touches.length === 1) sentuhX = e.touches[0].clientX;
    }, { passive: true });
    el.map.addEventListener("touchend", function (e) {
      if (sentuhX === null) return;
      const g = e.target.closest("[data-galeri]");
      const dx = e.changedTouches[0].clientX - sentuhX;
      sentuhX = null;
      if (!g) return;
      if (Math.abs(dx) > 45) geserGaleri(g, saatIni(g) + (dx < 0 ? 1 : -1));
    }, { passive: true });

    /* --- Bottom sheet --- */
    initSheet();

    window.addEventListener("resize", function () {
      if (map) map.invalidateSize();
      geserIndikatorTab();
      posisiBubble();
      posisikanKanan();
    });
  }

  /** Interaksi bottom sheet (tiga posisi) */
  function initSheet() {
    if (!el.sheetHandle) return;
    let dragging = false;
    let moved = false;
    let startY = 0;
    let startH = 0;

    el.sheetHandle.addEventListener("pointerdown", function (e) {
      dragging = true;
      moved = false;
      startY = e.clientY;
      startH = el.panel.getBoundingClientRect().height;
      el.panel.classList.add("is-dragging");
      if (el.sheetHandle.setPointerCapture) el.sheetHandle.setPointerCapture(e.pointerId);
    });

    el.sheetHandle.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      e.preventDefault();
      const dy = startY - e.clientY;
      if (Math.abs(dy) > 4) moved = true;
      const h = Math.max(0, Math.min(sheetHeights().full, startH + dy));
      el.panel.style.height = h + "px";
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      el.panel.classList.remove("is-dragging");
      const h = el.panel.getBoundingClientRect().height;
      el.panel.style.removeProperty("height");
      if (!moved) return;
      const s = sheetHeights();
      const posisi = h < s.half / 2 ? "closed" : h < (s.half + s.full) / 2 ? "half" : "full";
      setSheet(posisi);
    }
    el.sheetHandle.addEventListener("pointerup", endDrag);
    el.sheetHandle.addEventListener("pointercancel", endDrag);
    el.sheetHandle.addEventListener("click", function () {
      if (!moved) {
        const s = sheetHeights();
        setSheet(state.sheet === "closed" ? "half" : state.sheet === "half" ? "full" : "closed");
      }
      moved = false;
    });

    if (el.sheetFab) {
      el.sheetFab.addEventListener("click", function () { setSheet("half"); });
    }
  }

  /** Posisi label melayang pada slider */
  function posisiBubble() {
    if (!el.radiusBubble || !el.radiusRange) return;
    const min = parseInt(el.radiusRange.min, 10);
    const max = parseInt(el.radiusRange.max, 10);
    const val = parseInt(el.radiusRange.value, 10);
    const pct = ((val - min) / (max - min)) * 100;
    el.radiusBubble.style.left = pct + "%";
    el.radiusBubble.textContent = formatJarak(val);
  }

  function resetTampilan() {
    /* Reset = kembali ke state overview (batas kecamatan) */
    if (layerBatas) {
      state.activeId = null;
      state.selectedId = null;
      segarkanSemua();
      tandaiAktif(null);
      tampilanOverview();
      toast("Tampilan dikembalikan ke batas kecamatan");
      return;
    }
    const titik = objekWisata.concat(akomodasi).map(function (d) { return [d.lat, d.lng]; });
    map.flyToBounds(L.latLngBounds(titik), { padding: [80, 80], duration: 0.9, maxZoom: 15 });
    state.activeId = null;
    state.selectedId = null;
    segarkanSemua();
    tandaiAktif(null);
    toast("Tampilan peta direset");
  }

  function isiTargetBuffer() {
    let html = '<option value="all">Semua objek wisata</option>';
    objekWisata.forEach(function (o) {
      html += '<option value="' + esc(o.id) + '">' + esc(o.nama) + "</option>";
    });
    el.bufferTarget.innerHTML = html;
    el.bufferTarget.value = state.bufferTarget;
  }

  function isiTentang() {
    document.getElementById("aboutTitle").textContent = INFO_PROYEK.judul;
    document.getElementById("aboutDesc").textContent = INFO_PROYEK.deskripsi;
    document.getElementById("aboutMetode").innerHTML = INFO_PROYEK.metode.map(function (m) {
      return "<li>" + esc(m) + "</li>";
    }).join("");
    document.getElementById("aboutKelompok").innerHTML = INFO_PROYEK.kelompok.map(function (a) {
      return '<div class="person"><span>' + esc(a.nama) + '</span><span class="person__nim">' + esc(a.nim) + "</span></div>";
    }).join("");
    document.getElementById("aboutKuliah").textContent =
      INFO_PROYEK.mataKuliah + " · " + INFO_PROYEK.prodi + " · " + INFO_PROYEK.universitas;
    if (INFO_PROYEK.sumberBatas) {
      const p = document.createElement("p");
      p.className = "hint";
      p.textContent = INFO_PROYEK.sumberBatas;
      document.getElementById("aboutKuliah").parentNode.appendChild(p);
    }
  }

  /* ======================================================================
     16. RANGKAI INISIALISASI
     ====================================================================== */

  function init() {
    if (typeof window.L === "undefined") {
      const p = document.createElement("div");
      p.className = "empty";
      p.textContent = "Pustaka Leaflet gagal dimuat. Periksa koneksi internet, lalu muat ulang halaman.";
      el.panels.appendChild(p);
      return;
    }
    if (typeof L.markerClusterGroup !== "function") {
      const p = document.createElement("div");
      p.className = "empty";
      p.textContent = "Plugin Leaflet.markercluster gagal dimuat. Periksa koneksi internet, lalu muat ulang halaman.";
      el.panels.appendChild(p);
      return;
    }

    initPeta();
    initMarker();
    renderFilter();
    isiTargetBuffer();
    isiTentang();
    initEvent();

    /* Batas wilayah & tampilan awal (state overview) */
    const adaBatas = inisialisasiBatas();
    tampilanOverview();

    /* Bila batas tidak tersedia, langsung tampilkan seluruh titik */
    if (!adaBatas) {
      const titik = objekWisata.concat(akomodasi).map(function (d) { return [d.lat, d.lng]; });
      map.fitBounds(L.latLngBounds(titik), { padding: [80, 80] });
    }

    segarkanSemua();
    geserIndikatorTab();
    posisiBubble();

    /* Legenda: rata kanan bawah, tepat di atas pemilih peta dasar.
       Pada layar kecil legenda pindah ke kanan atas di bawah tombol zoom. */
    el.legend.classList.add("is-collapsed");
    el.legendToggle.setAttribute("aria-expanded", "false");
    posisikanKanan();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        map.invalidateSize();
        geserIndikatorTab();
        posisikanKanan();
      });
    }
    window.setTimeout(function () { map.invalidateSize(); geserIndikatorTab(); posisikanKanan(); }, 400);

    if (isMobile()) setSheet("half");
  }

  /**
   * Menata elemen kiri-bawah peta (skala & atribusi Leaflet) supaya tidak
   * tertutup panel mengambang, dan menjaga jarak elemen kanan tetap rapi.
   */
  function posisikanKanan() {
    if (!el.legend || !el.basemap) return;

    const mapRect = el.map.getBoundingClientRect();
    const panelRect = el.panel.getBoundingClientRect();
    const collapsed = el.app.classList.contains("panel-collapsed");
    /* Sisi kiri area peta yang terlihat (di sebelah kanan panel) */
    const kiriTampil = collapsed ? mapRect.left : panelRect.right;

    /* Kontrol Leaflet di kiri bawah digeser ke kanan panel (desktop)
       atau dipindah ke kiri atas (mobile, di bawah pencarian). */
    const kiriBawah = document.querySelector(".leaflet-bottom.leaflet-left");
    if (kiriBawah) {
      if (isMobile()) {
        kiriBawah.style.left = "";
      } else {
        kiriBawah.style.left = (kiriTampil - mapRect.left + 12) + "px";
      }
    }

    if (isMobile()) {
      el.legend.style.left = "";
      el.legend.style.bottom = "";
      el.legend.style.maxHeight = "";
      if (el.hintCard) el.hintCard.style.left = "";
      el.basemap.style.bottom = "";
      return;
    }

    /* Legenda di kiri bawah area peta yang terlihat */
    el.legend.style.left = (kiriTampil - mapRect.left + 16) + "px";
    /* Kartu petunjuk di tengah area peta yang terlihat */
    if (el.hintCard) {
      el.hintCard.style.left = ((kiriTampil + mapRect.right) / 2 - mapRect.left) + "px";
    }
    /* Pemilih peta dasar diberi ruang untuk atribusi Leaflet di bawahnya */
    el.basemap.style.bottom = "52px";

    const tinggiPeta = el.map.clientHeight || window.innerHeight;
    const tinggiPetaDasar = el.basemap.offsetHeight || 88;
    const jarak = 12;
    const bawah = 52 + tinggiPetaDasar + jarak;
    el.legend.style.bottom = bawah + "px";
    /* Batas tinggi: 45% layar, atau ruang tersisa di bawah kontrol zoom */
    const ruangAtas = tinggiPeta - bawah - 176; /* 176 = ruang kontrol zoom + reset */
    el.legend.style.maxHeight = Math.max(120, Math.min(tinggiPeta * 0.45, ruangAtas)) + "px";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
