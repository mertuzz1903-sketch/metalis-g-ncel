const SUPABASE_URL = "https://ypfywhteetwqikkbymis.supabase.co";
const SUPABASE_KEY = "sb_publishable_YizDtTQw5U1KrHeGbfNSPQ_U-lQxFRS";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const girisEkrani = document.getElementById("giris-ekrani");
const panelEkrani = document.getElementById("panel-ekrani");
const girisForm = document.getElementById("giris-form");
const hataMesaji = document.getElementById("hata-mesaji");
const bolumAdi = document.getElementById("bolum-adi");
const cikisBtn = document.getElementById("cikis-btn");

let BENIM_BOLUMUM = "";

async function oturumKontrol() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    panelGoster(session.user);
  }
}

function panelGoster(user) {
  BENIM_BOLUMUM = (user.user_metadata && user.user_metadata.bolum) || "";

  if (!BENIM_BOLUMUM) {
    hataMesaji.textContent = "Bu hesaba bölüm atanmamış. Admin ile görüş.";
    return;
  }

  girisEkrani.style.display = "none";
  panelEkrani.style.display = "block";
  bolumAdi.textContent = BENIM_BOLUMUM + " Bölümü";
  isleriGetir();
  supabaseClient.from("profiller").update({ son_giris: new Date().toISOString() }).eq("email", user.email);
}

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
supabaseClient.from("sayfa_ziyaretleri").insert({ sayfa: "İş Emirleri", ...cihazBilgisi() });

girisForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hataMesaji.textContent = "";

  const email = document.getElementById("email").value;
  const sifre = document.getElementById("sifre").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password: sifre });

  if (error) {
    hataMesaji.textContent = "Giriş başarısız: " + error.message;
    return;
  }

  panelGoster(data.user);
});

cikisBtn.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  panelEkrani.style.display = "none";
  girisEkrani.style.display = "block";
  girisForm.reset();
});

async function isleriGetir() {
  const { data, error } = await supabaseClient
    .from("is_emirleri")
    .select("*")
    .eq("atanan_bolum", BENIM_BOLUMUM)
    .order("created_at", { ascending: false });

  const liste = document.getElementById("is-listesi");
  liste.innerHTML = "";

  if (error) {
    liste.innerHTML = "<p>Hata: " + error.message + "</p>";
    return;
  }

  if (data.length === 0) {
    liste.innerHTML = "<p style='color:var(--text-dim)'>Bölümünüze atanmış iş emri yok.</p>";
    return;
  }

  data.forEach((is) => {
    const kutu = document.createElement("div");
    kutu.style.cssText = "background:var(--panel); border:1px solid var(--line); border-radius:6px; padding:14px 16px; margin-bottom:10px;";
    kutu.innerHTML = `
      <strong>${is.baslik}</strong> — ${is.atanan_kisi || ""}<br>
      <span style="color:var(--text-dim); font-size:0.92rem;">${is.aciklama || ""}</span><br>
      <small style="color:var(--text-dim); font-family:var(--font-mono); font-size:0.75rem;">
        ${is.veren_kisi ? "Veren: " + is.veren_kisi : ""} ${is.bitis_tarihi ? "· Bitiş: " + is.bitis_tarihi : ""}
      </small><br>
      <select data-id="${is.id}" class="durum-secim" style="margin-top:8px; width:auto; display:inline-block; background:var(--bg); color:var(--text); border:1px solid var(--line); border-radius:4px; padding:6px 10px; font-family:var(--font-mono);">
        <option value="beklemede" ${is.durum === "beklemede" ? "selected" : ""}>Beklemede</option>
        <option value="devam ediyor" ${is.durum === "devam ediyor" ? "selected" : ""}>Devam Ediyor</option>
        <option value="tamamlandi" ${is.durum === "tamamlandi" ? "selected" : ""}>Tamamlandı</option>
      </select>
    `;
    liste.appendChild(kutu);
  });

  document.querySelectorAll(".durum-secim").forEach((secim) => {
    secim.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      await supabaseClient.from("is_emirleri").update({ durum: e.target.value }).eq("id", id);
    });
  });
}

oturumKontrol();
