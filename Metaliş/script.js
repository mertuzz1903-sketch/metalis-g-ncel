const SUPABASE_URL = "https://ypfywhteetwqikkbymis.supabase.co";
const SUPABASE_KEY = "sb_publishable_YizDtTQw5U1KrHeGbfNSPQ_U-lQxFRS";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function ekibiGetir() {
  const { data, error } = await supabaseClient
    .from("ekip")
    .select("*")
    .order("sira", { ascending: true });

  const alan = document.getElementById("ekip-listesi");

  if (error) {
    alan.innerHTML = "<p>Ekip bilgisi yüklenemedi.</p>";
    return;
  }

  alan.innerHTML = "";
  data.forEach((kisi) => {
    const kart = document.createElement("div");
    kart.className = "team-card";
    kart.innerHTML = `
      <div class="team-name">${kisi.ad_soyad}</div>
      <div class="team-role">${kisi.unvan || ""}</div>
    `;
    alan.appendChild(kart);
  });
}

ekibiGetir();

// ---- ZİYARET TAKİBİ ----
function cihazBilgisi() {
  const ua = navigator.userAgent;
  let cihaz = "Masaüstü";
  if (/Tablet|iPad/i.test(ua)) cihaz = "Tablet";
  else if (/Mobi|Android/i.test(ua)) cihaz = "Mobil";

  let tarayici = "Diğer";
  if (ua.includes("Edg")) tarayici = "Edge";
  else if (ua.includes("Chrome")) tarayici = "Chrome";
  else if (ua.includes("Firefox")) tarayici = "Firefox";
  else if (ua.includes("Safari")) tarayici = "Safari";

  return { cihaz, tarayici };
}

async function ziyaretKaydet(sayfaAdi) {
  const { cihaz, tarayici } = cihazBilgisi();
  await supabaseClient.from("sayfa_ziyaretleri").insert({ sayfa: sayfaAdi, cihaz, tarayici });
}

ziyaretKaydet("Ana Sayfa");

async function isEmirleriGoster() {
  const { data, error } = await supabaseClient
    .from("is_emirleri")
    .select("*")
    .order("created_at", { ascending: false });

  const alan = document.getElementById("is-emri-goruntu");

  if (error) {
    alan.innerHTML = "<p>Veri yüklenemedi.</p>";
    return;
  }

  const renkler = {
    "beklemede": "durum-bekliyor",
    "devam ediyor": "durum-devam",
    "tamamlandi": "durum-tamam"
  };

  alan.innerHTML = "";
  data.forEach((is) => {
    const kart = document.createElement("div");
    kart.className = "track-card";
    kart.innerHTML = `
      <div class="track-top">
        <strong>${is.baslik}</strong>
        <span class="durum-etiket ${renkler[is.durum] || ""}">${is.durum}</span>
      </div>
      <p class="track-desc">${is.aciklama || ""}</p>
      <span class="track-atanan">${is.atanan_kisi ? "Sorumlu: " + is.atanan_kisi : ""}${is.veren_kisi ? " · Veren: " + is.veren_kisi : ""}${is.bitis_tarihi ? " · Bitiş: " + is.bitis_tarihi : ""}</span>
    `;
    alan.appendChild(kart);
  });

  grafikCiz(data);
}

function grafikCiz(data) {
  const sayilar = { "beklemede": 0, "devam ediyor": 0, "tamamlandi": 0 };
  data.forEach((is) => { if (sayilar[is.durum] !== undefined) sayilar[is.durum]++; });

  new Chart(document.getElementById("durum-grafik"), {
    type: "bar",
    data: {
      labels: ["Beklemede", "Devam Ediyor", "Tamamlandı"],
      datasets: [{
        data: [sayilar["beklemede"], sayilar["devam ediyor"], sayilar["tamamlandi"]],
        backgroundColor: ["#FFB84D", "#00D4FF", "#39FF88"],
        borderRadius: 4,
      }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { color: "#6E8579", stepSize: 1 }, grid: { color: "#1E2C24" } },
        x: { ticks: { color: "#DCEAE1", font: { family: "IBM Plex Mono" } }, grid: { display: false } }
      }
    }
  });
}

isEmirleriGoster();
