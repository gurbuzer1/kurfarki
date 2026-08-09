/* Kur farkı hesabı — saf, ağsız, bağımlılıksız.
 *
 * Soru: yurt dışı harcamanda bankan/kartın sana kaç kur uyguladı ve bu,
 * o günün resmî referans kurundan ne kadar saptı?
 *
 * ⚠️ ÜÇ DOĞRULUK NOKTASI:
 *
 * 1. ECB REFERANS KURU TİCARİ BİR KUR DEĞİLDİR. Her iş günü ~16:00 CET'te
 *    yayımlanan bir REFERANS'tır; hiçbir banka bu kurdan işlem yapmak
 *    zorunda değil. Bu yüzden çıkan fark "fazla aldılar" KANITI değil,
 *    "referanstan sapma" ÖLÇÜSÜDÜR. Sonuç metni bunu söylemek zorunda.
 *
 * 2. HAFTA SONU YAYIN YOK. Ölçüldü: 90 günlük seride 24 yayınsız gün var
 *    ve HEPSİ cumartesi-pazar. Harcama hafta sonundaysa bir önceki iş
 *    gününün kuru kullanılır — ve app bunu SESSİZCE yapmaz, hangi günün
 *    kurunu kullandığını yazar. Sessizce yapmak, kullanıcının doğrulama
 *    imkânını elinden alır.
 *
 * 3. TABAN EURO. ECB her şeyi EUR karşılığı yayımlar. EUR olmayan iki para
 *    arasındaki çevrimde iki kur bölünür (çapraz kur) ve bu ek bir varsayım
 *    olduğu için ayrıca belirtilir.
 */

/** Verilen tarih için kur satırı; yoksa GERİYE doğru en yakın yayın günü. */
export function kurGunu(set, tarihISO, geriGun = 7) {
  if (!set?.veri || !/^\d{4}-\d{2}-\d{2}$/.test(String(tarihISO || ''))) return null;
  const d = new Date(tarihISO + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return null;
  for (let i = 0; i <= geriGun; i++) {
    const iso = new Date(d.getTime() - i * 86400000).toISOString().slice(0, 10);
    if (set.veri[iso]) {
      return { gun: iso, kur: set.veri[iso], kaydirma: i, istenen: tarihISO };
    }
  }
  return null;
}

/** 1 birim `para` kaç EUR eder. EUR için 1. */
function euroCinsinden(kurSatiri, para) {
  if (para === 'EUR') return 1;
  const k = kurSatiri[para];
  return k > 0 ? 1 / k : null;
}

/**
 * `tutar` birimi `harcamaParasi` olan bir harcama, `odenen` birimi
 * `hesapParasi` olarak hesaptan çıktıysa uygulanan kur ve referanstan sapma.
 */
export function farkHesapla(set, {
  tarih, harcamaParasi, tutar, hesapParasi, odenen,
}) {
  const notlar = [];
  if (!(tutar > 0) || !(odenen > 0)) {
    return { sonuc: 'eksik-girdi', notlar: ['Harcama tutarını ve hesabından çıkan tutarı gir.'] };
  }
  const g = kurGunu(set, tarih);
  if (!g) {
    return {
      sonuc: 'kur-yok',
      notlar: [`${tarih} için elimizdeki veride kur yok. Veri ${set?.ilk} – ${set?.son} arasını kapsıyor.`],
    };
  }
  if (g.kaydirma > 0) {
    const gun = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][
      new Date(g.istenen + 'T00:00:00Z').getUTCDay()];
    notlar.push(`${g.istenen} ${gun} — ECB o gün kur yayımlamıyor. ${g.gun} tarihli son yayın kullanıldı.`);
  }

  const a = euroCinsinden(g.kur, harcamaParasi);
  const b = euroCinsinden(g.kur, hesapParasi);
  if (a == null || b == null) {
    const eksik = a == null ? harcamaParasi : hesapParasi;
    return { sonuc: 'para-yok', notlar: [...notlar, `${eksik} ECB referans listesinde yok; hesaplanamıyor.`] };
  }
  if (harcamaParasi !== 'EUR' && hesapParasi !== 'EUR') {
    notlar.push('İki para birimi de euro değil; referans kuru ikisinin euro karşılığından türetildi (çapraz kur).');
  }

  // Referansa göre olması gereken tutar.
  const referansKur = a / b;                 // 1 harcamaParasi = X hesapParasi
  const olmasiGereken = tutar * referansKur;
  const uygulananKur = odenen / tutar;
  const fark = odenen - olmasiGereken;
  const yuzde = (uygulananKur / referansKur - 1) * 100;

  notlar.push('ECB referans kuru ticari bir kur değildir; her iş günü yayımlanan bir referanstır. Buradaki fark "fazla alındı" kanıtı değil, referanstan sapma ölçüsüdür.');

  return {
    sonuc: 'hesaplandi',
    gun: g.gun, istenenGun: g.istenen, kaydirma: g.kaydirma,
    referansKur: Math.round(referansKur * 1e6) / 1e6,
    uygulananKur: Math.round(uygulananKur * 1e6) / 1e6,
    olmasiGereken: Math.round(olmasiGereken * 100) / 100,
    fark: Math.round(fark * 100) / 100,
    yuzde: Math.round(yuzde * 100) / 100,
    lehte: fark < 0,
    notlar,
  };
}

/** Yılda kaç kez böyle harcarsan ne eder — soyut yüzdeyi somutlaştırır. */
export function yillikTahmin(fark, aylikIslem) {
  if (!(aylikIslem > 0) || !Number.isFinite(fark)) return null;
  return Math.round(fark * aylikIslem * 12 * 100) / 100;
}

/** Verinin yaşı — bayatlık gizlenmez. */
export function veriYasi(set, bugunISO) {
  if (!set?.son) return null;
  const gun = Math.floor((new Date(bugunISO + 'T00:00:00Z') - new Date(set.son + 'T00:00:00Z')) / 86400000);
  return { son: set.son, gun, bayat: gun > 7 };
}
