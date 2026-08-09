import fs from 'node:fs';
import { farkHesapla, kurGunu, yillikTahmin, veriYasi } from './hesap.mjs';
const set = JSON.parse(fs.readFileSync(new URL('../data/kurlar.json', import.meta.url), 'utf8'));
let g = 0, k = 0;
const t = (a, f) => { try { f(); g++; console.log('  ok   ' + a); } catch (e) { k++; console.log('  KALDI ' + a + ' — ' + e.message); } };
const esit = (a, b, m) => { if (a !== b) throw new Error((m || '') + ' beklenen ' + b + ' gelen ' + a); };
const yakin = (a, b, tol, m) => { if (Math.abs(a - b) > tol) throw new Error((m || '') + ' ' + a + ' vs ' + b); };

console.log('\nVeri butunlugu — GERCEK ECB seti');
t('60+ yayin gunu var', () => { if (set.gun < 60) throw new Error(set.gun); });
t('29 para birimi', () => esit(set.paralar.length, 29));
t('taban EUR', () => esit(set.taban, 'EUR'));
t('TRY tasiniyor', () => { if (!set.paralar.includes('TRY')) throw new Error('TRY yok'); });
t('her gunde ayni para seti', () => {
  const n = set.paralar.length;
  const eksik = Object.entries(set.veri).filter(([, k2]) => Object.keys(k2).length !== n);
  if (eksik.length) throw new Error(eksik.length + ' gunde eksik (' + eksik[0][0] + ')');
});

console.log('\n🔥 HAFTA SONU — sessizce kaydirma YASAK');
t('is gunu istenirse kaydirma 0', () => {
  const g2 = kurGunu(set, set.son);
  esit(g2.kaydirma, 0);
});
t('hafta sonu istenirse GERIYE kayar', () => {
  // Son gunden sonraki ilk cumartesiyi bul
  const d = new Date(set.son + 'T00:00:00Z');
  while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() - 1);
  const cmt = d.toISOString().slice(0, 10);
  const g2 = kurGunu(set, cmt);
  if (!g2) throw new Error('kur bulunamadi');
  if (g2.kaydirma < 1) throw new Error('cumartesi icin kaydirma yapilmadi: ' + JSON.stringify(g2));
});
t('kaydirma yapildiginda SEBEBI yazilir', () => {
  const d = new Date(set.son + 'T00:00:00Z');
  while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() - 1);
  const r = farkHesapla(set, { tarih: d.toISOString().slice(0, 10), harcamaParasi: 'USD', tutar: 100, hesapParasi: 'EUR', odenen: 90 });
  if (!r.notlar.some((n) => /ECB o g[üu]n kur yay[ıi]mlam[ıi]yor/.test(n))) throw new Error('kaydirma notu yok');
});
t('cok eski tarih -> kur-yok, TAHMIN URETMEZ', () => {
  const r = farkHesapla(set, { tarih: '2019-01-01', harcamaParasi: 'USD', tutar: 100, hesapParasi: 'EUR', odenen: 90 });
  esit(r.sonuc, 'kur-yok');
});

console.log('\nHesap dogrulugu — ELDE kontrol');
t('referans kurla tam odenirse fark ~0', () => {
  const gun = set.son, usd = set.veri[gun].USD;      // 1 EUR = usd USD
  const referans = 1 / usd;                          // 1 USD = referans EUR
  const r = farkHesapla(set, { tarih: gun, harcamaParasi: 'USD', tutar: 100, hesapParasi: 'EUR', odenen: 100 * referans });
  esit(r.sonuc, 'hesaplandi');
  yakin(r.fark, 0, 0.01, 'fark');
  yakin(r.yuzde, 0, 0.01, 'yuzde');
});
t('%3 fazla odenirse yuzde ~3 cikar', () => {
  const gun = set.son, usd = set.veri[gun].USD;
  const referans = 1 / usd;
  const r = farkHesapla(set, { tarih: gun, harcamaParasi: 'USD', tutar: 100, hesapParasi: 'EUR', odenen: 100 * referans * 1.03 });
  yakin(r.yuzde, 3, 0.02, 'yuzde');
  if (r.lehte) throw new Error('fazla odenmisken "lehte" isaretlendi');
});
t('AZ odenirse LEHTE isaretlenir', () => {
  const gun = set.son, usd = set.veri[gun].USD;
  const r = farkHesapla(set, { tarih: gun, harcamaParasi: 'USD', tutar: 100, hesapParasi: 'EUR', odenen: 100 * (1 / usd) * 0.98 });
  if (!r.lehte) throw new Error('lehte isaretlenmedi');
  if (!(r.fark < 0)) throw new Error('fark pozitif: ' + r.fark);
});
t('EUR harcamasi EUR hesaptan: referans kur 1', () => {
  const r = farkHesapla(set, { tarih: set.son, harcamaParasi: 'EUR', tutar: 100, hesapParasi: 'EUR', odenen: 100 });
  yakin(r.referansKur, 1, 1e-9, 'referansKur');
  yakin(r.fark, 0, 0.01, 'fark');
});
t('CAPRAZ kur (USD -> TRY) hesaplanir ve BELIRTILIR', () => {
  const gun = set.son, { USD, TRY } = set.veri[gun];
  const beklenen = (1 / USD) / (1 / TRY);           // 1 USD = ? TRY
  const r = farkHesapla(set, { tarih: gun, harcamaParasi: 'USD', tutar: 100, hesapParasi: 'TRY', odenen: 100 * beklenen });
  yakin(r.referansKur, beklenen, 1e-4, 'capraz kur');
  if (!r.notlar.some((n) => /[çc]apraz kur/i.test(n))) throw new Error('capraz kur notu yok');
});

console.log('\nDurustluk — referans kur TICARI kur DEGIL');
t('her hesapta referans uyarisi yazilir', () => {
  const r = farkHesapla(set, { tarih: set.son, harcamaParasi: 'USD', tutar: 100, hesapParasi: 'EUR', odenen: 95 });
  if (!r.notlar.some((n) => /ticari bir kur de[ğg]ildir/.test(n))) throw new Error('uyari yok');
  if (!r.notlar.some((n) => /kan[ıi]t[ıi] de[ğg]il/.test(n))) throw new Error('"kanit degil" ifadesi yok');
});
t('bilinmeyen para birimi -> para-yok, UYDURMAZ', () => {
  const r = farkHesapla(set, { tarih: set.son, harcamaParasi: 'XYZ', tutar: 100, hesapParasi: 'EUR', odenen: 90 });
  esit(r.sonuc, 'para-yok');
});
t('eksik girdi -> eksik-girdi', () => {
  esit(farkHesapla(set, { tarih: set.son, harcamaParasi: 'USD', tutar: 0, hesapParasi: 'EUR', odenen: 90 }).sonuc, 'eksik-girdi');
});

console.log('\nYillik tahmin ve veri yasi');
t('yillik tahmin = fark x adet x 12', () => esit(yillikTahmin(2.5, 3), 90));
t('adet yoksa null', () => esit(yillikTahmin(2.5, 0), null));
t('veri yasi hesaplanir', () => { const y = veriYasi(set, '2026-08-08'); if (!y || y.gun < 0) throw new Error(JSON.stringify(y)); });
t('7 gunden eskiyse BAYAT', () => { if (!veriYasi({ son: '2026-01-01' }, '2026-08-08').bayat) throw new Error('bayat degil'); });

console.log('\n' + (k ? `${k} KALDI, ${g} gecti` : `${g} kontrolun ${g}'i gecti`));
process.exit(k ? 1 : 0);
