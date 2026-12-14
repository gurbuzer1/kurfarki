/* Arayüz. Kural bilgisi core/hesap.mjs'de; ekran yalnızca gösterir.
 * Özellikle "referans kur ticari kur değildir" uyarısı MOTORDAN gelir —
 * ekranın onu yumuşatması ya da atlaması, ürünün tezini yalana çevirirdi. */
import { farkHesapla, yillikTahmin, veriYasi } from '../core/hesap.mjs';

const $ = (id) => document.getElementById(id);
const KACIS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const kacir = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => KACIS[c]);
const say = (n, b = 2) => n == null ? '—'
  : n.toLocaleString('tr', { minimumFractionDigits: b, maximumFractionDigits: b });

let set = null;

function ciz() {
  const s = $('sonuc');
  s.classList.remove('gizli');

  const r = farkHesapla(set, {
    tarih: $('tarih').value,
    harcamaParasi: $('harcamaParasi').value,
    tutar: Number($('tutar').value) || 0,
    hesapParasi: $('hesapParasi').value,
    odenen: Number($('odenen').value) || 0,
  });

  if (r.sonuc !== 'hesaplandi') {
    s.innerHTML = '<p class="tutar">—</p><ul class="neden">' +
      r.notlar.map((n) => '<li>' + kacir(n) + '</li>').join('') + '</ul>';
    return;
  }

  const hp = kacir($('hesapParasi').value);
  const mutlak = Math.abs(r.fark);
  // ⚠️ SIFIR FARK "referansin altinda" DEGILDIR. QA'da yakalandi: tam
  // referans kurdan odendiginde ekran "Referansin altinda −0,00 EUR"
  // diyordu. Kurusa yuvarlaninca sifir olan fark AYRI bir durumdur.
  const esit = mutlak < 0.005;
  const fazla = !esit && !r.lehte;
  const yuzdeMetni = (r.yuzde > 0 ? '+' : '') + say(r.yuzde, 2) + '%';

  const satir = (a, b) => '<div class="satir"><span>' + a + '</span><b>' + b + '</b></div>';

  // Yillik tahmin SOYUT yuzdeyi somutlastirir; ama kullanici adet girmediyse
  // UYDURULMAZ.
  const aylik = Number($('aylik').value) || 0;
  const yillik = esit ? null : yillikTahmin(r.fark, aylik);

  const rozet = esit ? 'Referansla aynı' : fazla ? 'Referansın üstünde' : 'Referansın altında';
  const renk = esit ? '' : fazla ? 'kotu' : 'iyi';
  const isaret = esit ? '' : fazla ? '+' : '−';
  const aciklama = esit
    ? 'Uygulanan kur, o günün referans kuruyla kuruşuna kadar aynı.'
    : 'Bu tek harcamada referans kura göre ' +
      (fazla ? 'fazladan ödediğin' : 'daha az ödediğin') + ' tutar (' + yuzdeMetni + ').';
  s.innerHTML =
    '<div class="rozet ' + renk + '">' + rozet + '</div>' +
    '<p class="tutar ' + renk + '">' + isaret + say(mutlak) + ' ' + hp + '</p>' +
    '<p class="alt" style="margin:0 0 10px">' + aciklama + '</p>' +
    satir('Referans kur (' + kacir(r.gun) + ')', say(r.referansKur, 6)) +
    satir('Uygulanan kur', say(r.uygulananKur, 6)) +
    satir('Referansa göre olması gereken', say(r.olmasiGereken) + ' ' + hp) +
    satir('Hesabından çıkan', say(Number($('odenen').value)) + ' ' + hp) +
    (yillik != null
      ? satir('Ayda ' + aylik + ' kez ise yılda', (yillik > 0 ? '+' : '−') + say(Math.abs(yillik)) + ' ' + hp)
      : '') +
    '<ul class="neden">' + r.notlar.map((n) => '<li>' + kacir(n) + '</li>').join('') + '</ul>';
}

(async () => {
  try {
    const r = await fetch('./data/kurlar.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    set = await r.json();
  } catch (e) {
    $('durum').textContent = 'Kurlar yüklenemedi (' + e.message + ').';
    return;
  }

  // EUR listede yok (taban o) — elle basa eklenir.
  const paralar = ['EUR', ...set.paralar];
  for (const [id, varsayilan] of [['harcamaParasi', 'USD'], ['hesapParasi', 'EUR']]) {
    const el = $(id);
    el.innerHTML = paralar.map((p) => '<option value="' + p + '">' + p + '</option>').join('');
    el.value = varsayilan;
    el.disabled = false;
  }
  $('tarih').value = set.son;
  $('tarih').min = set.ilk;
  $('tarih').max = set.son;
  $('hesapla').disabled = false;
  $('hesapla').addEventListener('click', ciz);

  const yas = veriYasi(set, new Date().toISOString().slice(0, 10));
  $('durum').innerHTML = 'ECB referans kurları · <b>' + kacir(set.ilk) + '</b> – <b>' +
    kacir(set.son) + '</b> · ' + set.gun + ' yayın günü · ' + set.paralar.length + ' para birimi' +
    (yas && yas.bayat ? ' — <b>veri ' + yas.gun + ' gün eski</b>' : '') + '.';

  $('feragat').textContent =
    'Kaynak: Avrupa Merkez Bankası günlük referans kurları. Bu kurlar her iş günü ' +
    'yaklaşık 16:00 CET\'te yayımlanan REFERANS değerlerdir; hiçbir banka bu kurdan işlem ' +
    'yapmak zorunda değildir ve gerçek işlem kuru gün içi saate, karta ve aracı kuruma göre ' +
    'değişir. Buradaki fark bir hak iddiası değil, referanstan sapmanın ölçüsüdür.';
})();
