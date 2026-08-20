// 1) Buraya kendi Supabase bilgilerini yapıştır
const SUPABASE_URL = "https://ypfywhteetwqikkbymis.supabase.co";
const SUPABASE_KEY = "sb_publishable_YizDtTQw5U1KrHeGbfNSPQ_U-lQxFRS";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const girisEkrani = document.getElementById("giris-ekrani");
const panelEkrani = document.getElementById("panel-ekrani");
const girisForm = document.getElementById("giris-form");
const hataMesaji = document.getElementById("hata-mesaji");
const kullaniciEmail = document.getElementById("kullanici-email");
const cikisBtn = document.getElementById("cikis-btn");
const isEmriForm = document.getElementById("is-emri-form");

// Sayfa açılınca zaten giriş yapılmış mı diye kontrol et
async function oturumKontrol() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    if (await adminMi(session.user)) {
      panelGoster(session.user.email);
    }
  }
}

let BENIM_ROLUM = "";

function panelGoster(email) {
  girisEkrani.style.display = "none";
  panelEkrani.style.display = "block";
  kullaniciEmail.textContent = email;
  isEmirleriGetir();
  ekibiYonetGetir();
  calisanlariYukle();
  kullanicilariGetir();
  ziyaretIstatistikGetir();
  islemKayitlariGetir();

  if (BENIM_ROLUM === "yonetici") {
    document.getElementById("ekip-form").style.display = "none";
  }
}

// ---- İŞLEM KAYDI (audit log) ----
async function islemKaydet(islem, detay) {
  const { data: { session } } = await supabaseClient.auth.getSession();
  await supabaseClient.from("islem_kayitlari").insert({
    yapan_email: session.user.email,
    islem: islem,
    detay: detay,
  });
  islemKayitlariGetir();
}

async function islemKayitlariGetir() {
  const { data } = await supabaseClient
    .from("islem_kayitlari")
    .select("*")
    .order("zaman", { ascending: false })
    .limit(20);

  const liste = document.getElementById("islem-listesi");
  if (!data) { liste.innerHTML = ""; return; }
  liste.innerHTML = data.map((k) =>
    `<div class="is-emri-karti"><span class="meta-satir">${new Date(k.zaman).toLocaleString("tr-TR")}</span><br>
    <strong>${k.yapan_email}</strong> — ${k.islem} ${k.detay ? "(" + k.detay + ")" : ""}</div>`
  ).join("");
}

// ---- KULLANICILAR ----
async function kullanicilariGetir() {
  const { data, error } = await supabaseClient.from("profiller").select("*").order("email");
  const liste = document.getElementById("kullanici-listesi");

  if (error || !data) { liste.innerHTML = "<p>Hata: " + (error ? error.message : "veri yok") + "</p>"; return; }

  liste.innerHTML = data.map((k) => `
    <div class="is-emri-karti">
      <strong>${k.email}</strong> — ${k.rol || "rol yok"}<br>
      <span class="meta-satir">
        Kayıt: ${new Date(k.kayit_tarihi).toLocaleDateString("tr-TR")}
        · Son giriş: ${k.son_giris ? new Date(k.son_giris).toLocaleString("tr-TR") : "hiç girmedi"}
        · ${k.aktif ? "🟢 Aktif" : "🔴 Pasif"}
      </span><br>
      <button data-email="${k.email}" data-aktif="${k.aktif}" class="aktif-toggle-btn" style="margin-top:6px;">
        ${k.aktif ? "Devre Dışı Bırak" : "Aktifleştir"}
      </button>
    </div>
  `).join("");

  document.querySelectorAll(".aktif-toggle-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const email = e.target.dataset.email;
      const yeniDurum = e.target.dataset.aktif !== "true";
      await supabaseClient.from("profiller").update({ aktif: yeniDurum }).eq("email", email);
      islemKaydet(yeniDurum ? "Kullanıcı aktifleştirildi" : "Kullanıcı devre dışı bırakıldı", email);
      kullanicilariGetir();
    });
  });
}

// ---- ZİYARET İSTATİSTİKLERİ ----
async function ziyaretIstatistikGetir() {
  const { data, error } = await supabaseClient
    .from("sayfa_ziyaretleri")
    .select("*")
    .order("zaman", { ascending: false })
    .limit(500);

  if (error || !data) return;

  // Son 7 gün, güne göre say
  const gunler = [];
  const bugun = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(bugun);
    d.setDate(d.getDate() - i);
    gunler.push(d.toLocaleDateString("tr-TR", { weekday: "short", day: "numeric" }));
  }
  const sayilar = new Array(7).fill(0);
  data.forEach((z) => {
    const fark = Math.floor((bugun - new Date(z.zaman)) / (1000 * 60 * 60 * 24));
    if (fark >= 0 && fark < 7) sayilar[6 - fark]++;
  });

  new Chart(document.getElementById("ziyaret-grafik"), {
    type: "bar",
    data: { labels: gunler, datasets: [{ data: sayilar, backgroundColor: "#39FF88", borderRadius: 4 }] },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { color: "#6E8579" }, grid: { color: "#1E2C24" } },
        x: { ticks: { color: "#DCEAE1", font: { family: "IBM Plex Mono" } }, grid: { display: false } }
      }
    }
  });

  const cihazSayim = {};
  data.forEach((z) => { cihazSayim[z.cihaz] = (cihazSayim[z.cihaz] || 0) + 1; });
  document.getElementById("cihaz-ozet").textContent =
    "Cihaz dağılımı (son 500 ziyaret): " + Object.entries(cihazSayim).map(([k, v]) => `${k}: ${v}`).join(" · ");
}

async function adminMi(user) {
  const rol = user.user_metadata && user.user_metadata.rol;
  if (rol !== "admin" && rol !== "yonetici") {
    await supabaseClient.auth.signOut();
    hataMesaji.textContent = "Bu hesabın admin paneline erişim yetkisi yok. Lütfen sitedeki 'İş Emirleri' sayfasını kullanın.";
    return false;
  }

  const { data: profil } = await supabaseClient.from("profiller").select("aktif").eq("email", user.email).maybeSingle();
  if (profil && profil.aktif === false) {
    await supabaseClient.auth.signOut();
    hataMesaji.textContent = "Bu hesap devre dışı bırakılmış.";
    return false;
  }

  BENIM_ROLUM = rol;
  await supabaseClient.from("profiller").update({ son_giris: new Date().toISOString() }).eq("email", user.email);
  return true;
}

async function isEmirleriGetir() {
  const { data, error } = await supabaseClient
    .from("is_emirleri")
    .select("*")
    .order("created_at", { ascending: false });

  const liste = document.getElementById("is-emri-listesi");
  liste.innerHTML = "";

  if (error) {
    liste.innerHTML = "<p>Hata: " + error.message + "</p>";
    return;
  }

  data.forEach((is) => {
    const kutu = document.createElement("div");
    kutu.className = "is-emri-karti";
    kutu.innerHTML = `
      <strong>${is.baslik}</strong> — ${is.atanan_kisi || "atanmamış"}<br>
      <span>${is.aciklama || ""}</span><br>
      <small class="meta-satir">${is.veren_kisi ? "Veren: " + is.veren_kisi : ""} ${is.bitis_tarihi ? "· Bitiş: " + is.bitis_tarihi : ""}</small><br>
      <select data-id="${is.id}" class="durum-secim">
        <option value="beklemede" ${is.durum === "beklemede" ? "selected" : ""}>Beklemede</option>
        <option value="devam ediyor" ${is.durum === "devam ediyor" ? "selected" : ""}>Devam Ediyor</option>
        <option value="tamamlandi" ${is.durum === "tamamlandi" ? "selected" : ""}>Tamamlandı</option>
      </select>
      <button data-id="${is.id}" class="sil-btn">Sil</button>
    `;
    liste.appendChild(kutu);
  });

  // Durum değiştirilince güncelle
  document.querySelectorAll(".durum-secim").forEach((secim) => {
    secim.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("is_emirleri").update({ durum: e.target.value }).eq("id", id);
      islemKaydet("İş emri durumu değiştirildi", e.target.value);
    });
  });

  // Sil butonuna basılınca kaydı sil
  document.querySelectorAll(".sil-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("is_emirleri").delete().eq("id", id);
      islemKaydet("İş emri silindi", "id: " + id);
      isEmirleriGetir();
    });
  });
}

// Yeni iş emri ekleme formu
isEmriForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const baslik = document.getElementById("baslik").value;
  const aciklama = document.getElementById("aciklama").value;
  const atanan = document.getElementById("atanan-secim").value;
  const veren = document.getElementById("veren").value;
  const bitis = document.getElementById("bitis").value;

  await supabaseClient.from("is_emirleri").insert({
    baslik: baslik,
    aciklama: aciklama,
    atanan_kisi: atanan,
    atanan_bolum: bolumSecim.value,
    veren_kisi: veren,
    bitis_tarihi: bitis || null,
  });

  isEmriForm.reset();
  bolumSecim.value = "";
  atananSecim.innerHTML = '<option value="">Önce bölüm seç</option>';
  islemKaydet("İş emri eklendi", baslik);
  isEmirleriGetir();
});

// ---- EKİP YÖNETİMİ ----
const ekipForm = document.getElementById("ekip-form");

async function ekibiYonetGetir() {
  const { data, error } = await supabaseClient
    .from("ekip")
    .select("*")
    .order("sira", { ascending: true });

  const liste = document.getElementById("ekip-yonetim-listesi");
  liste.innerHTML = "";

  if (error) {
    liste.innerHTML = "<p>Hata: " + error.message + "</p>";
    return;
  }

  data.forEach((kisi) => {
    const kutu = document.createElement("div");
    kutu.className = "is-emri-karti";
    kutu.innerHTML = `
      <strong>${kisi.ad_soyad}</strong> — ${kisi.unvan || ""}
      <button data-id="${kisi.id}" class="ekip-sil-btn">Sil</button>
    `;
    liste.appendChild(kutu);
  });

  document.querySelectorAll(".ekip-sil-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("ekip").delete().eq("id", id);
      islemKaydet("Ekip üyesi silindi", "id: " + id);
      ekibiYonetGetir();
    });
  });
}

ekipForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const ad = document.getElementById("ekip-ad").value;
  const unvan = document.getElementById("ekip-unvan").value;

  const { data: mevcut } = await supabaseClient.from("ekip").select("sira").order("sira", { ascending: false }).limit(1);
  const yeniSira = mevcut && mevcut.length ? mevcut[0].sira + 1 : 1;

  await supabaseClient.from("ekip").insert({ ad_soyad: ad, unvan: unvan, sira: yeniSira });

  ekipForm.reset();
  islemKaydet("Ekip üyesi eklendi", ad);
  ekibiYonetGetir();
});

// ---- ÇALIŞANLAR: bölüm seçip isim seçme ----
let TUM_CALISANLAR = [];
const bolumSecim = document.getElementById("bolum-secim");
const atananSecim = document.getElementById("atanan-secim");

async function calisanlariYukle() {
  const { data, error } = await supabaseClient.from("calisanlar").select("*").order("ad_soyad");

  if (error) {
    console.error("Çalışanlar yüklenemedi:", error.message);
    bolumSecim.innerHTML = '<option value="">Hata: ' + error.message + '</option>';
    return;
  }

  if (!data || data.length === 0) {
    bolumSecim.innerHTML = '<option value="">Çalışan bulunamadı — SQL çalıştırıldı mı?</option>';
    return;
  }

  TUM_CALISANLAR = data;

  const bolumler = [...new Set(data.map((c) => c.bolum))];
  bolumSecim.innerHTML = '<option value="">Bölüm seç</option>';
  bolumler.forEach((b) => {
    const opt = document.createElement("option");
    opt.value = b;
    opt.textContent = b;
    bolumSecim.appendChild(opt);
  });
}

bolumSecim.addEventListener("change", () => {
  const secilenBolum = bolumSecim.value;
  atananSecim.innerHTML = '<option value="">İsim seç</option>';

  if (!secilenBolum) {
    atananSecim.innerHTML = '<option value="">Önce bölüm seç</option>';
    return;
  }

  TUM_CALISANLAR
    .filter((c) => c.bolum === secilenBolum)
    .forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.ad_soyad;
      opt.textContent = c.ad_soyad + (c.unvan ? " — " + c.unvan : "");
      atananSecim.appendChild(opt);
    });
});

// Giriş formu gönderilince
girisForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hataMesaji.textContent = "";

  const email = document.getElementById("email").value;
  const sifre = document.getElementById("sifre").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: email,
    password: sifre,
  });

  if (error) {
    hataMesaji.textContent = "Giriş başarısız: " + error.message;
    return;
  }

  if (!(await adminMi(data.user))) {
    return;
  }

  panelGoster(data.user.email);
});

// Çıkış butonu
cikisBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  panelEkrani.style.display = "none";
  girisEkrani.style.display = "block";
  girisForm.reset();
});

oturumKontrol();
