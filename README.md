# Kur farkı (`kurfarki`)

Yurt dışı harcamanda bankan/kartın hangi kuru uyguladı ve bu, o günün
**ECB referans kurundan** ne kadar saptı?

**29 para birimi · 65 yayın günü · 26 KB · çevrimdışı · veri dışarı çıkmaz.**

---

## Çalıştırma

```bash
npm start          # http://localhost:5353
npm test           # 21 kontrol
npm run veri       # kurları tazele
```

Derleme adımı yok, bağımlılık yok.

## 🚨 Bu araç ne İDDİA ETMEZ

**ECB referans kuru ticari bir kur değildir.** Her iş günü yaklaşık 16:00
CET'te yayımlanan bir *referans*tır; hiçbir banka o kurdan işlem yapmak
zorunda değildir ve gerçek işlem kuru gün içi saate, karta ve aracı kuruma
göre değişir.

Bu yüzden çıkan fark **"fazla alındı" kanıtı değil, referanstan sapmanın
ölçüsüdür.** Bu cümle her sonuçta ekranda görünür ve testi vardır — ürünün
tezi bu olduğu için en kolay abartılacak yer burasıydı.

## Üç doğruluk noktası

### 1. Hafta sonu sessizce kaydırılmaz
Ölçüldü: 90 günlük seride **24 yayınsız gün var ve hepsi cumartesi-pazar**
(hafta içi tatil boşluğu yok). Harcama hafta sonundaysa bir önceki iş
gününün kuru kullanılır — ve araç bunu **yazar**:

> *1 Ağustos Cumartesi — ECB o gün kur yayımlamıyor. 31 Temmuz tarihli son
> yayın kullanıldı.*

Sessizce kaydırmak, kullanıcının sonucu doğrulama imkânını elinden alırdı.

### 2. Çapraz kur belirtilir
ECB her şeyi euro karşılığı yayımlar. İki para da euro değilse (USD→TRY gibi)
kur ikisinin euro karşılığından türetilir; bu ek bir varsayım olduğu için
ayrıca söylenir.

### 3. Sıfır fark "referansın altında" değildir
QA'da yakalandı: tam referans kurdan ödendiğinde ekran *"Referansın altında
−0,00 EUR"* diyordu. Kuruşa yuvarlanınca sıfır olan fark artık **ayrı bir
durum**: *"Referansla aynı."*

## Doğrulama

Hesap elden kontrol edildi (2026-08-07, 1 EUR = 1,1535 USD → 1 USD = 0,866927 EUR):

| senaryo | elde hesap | ekran |
|---|---|---|
| 100 USD, tam referanstan | fark 0 | "Referansla aynı" ✔ |
| 100 USD, 90,16 EUR ödendi | (90,16 − 86,69) = **3,47 EUR**, %4,00 | +3,47 · +%4,00 ✔ |
| Hafta sonu 1 Ağu | 31 Tem kuru | kaydırma yazıldı ✔ |

## Ne YAPMAZ

- Tahmin üretmez: veri aralığı dışında bir tarih ya da listede olmayan bir
  para birimi verilirse **"hesaplanamıyor"** der.
- Kendi harcama tutarını girmezsen fark hesaplamaz.
- Ayda kaç kez harcadığını girmezsen **yıllık tahmin üretmez**.

## Veri

Kaynak: **Avrupa Merkez Bankası** günlük referans kurları
(`eurofxref-hist-90d.xml`), anahtar gerektirmez.

⚠️ **Tırnak tuzağı:** ECB'nin *günlük* dosyası tek tırnak (`time='…'`),
*geçmiş* dosyası çift tırnak (`time="…"`) kullanıyor. Tek söz dizimine göre
yazılan desen diğerini **sessizce kaçırır** ve "0 gün" döndürür. `data/cek.mjs`
ikisini de kabul eder.

## Yapı

```
core/hesap.mjs       kur farkı motoru (saf, bağımlılıksız)
core/hesap.test.mjs  21 kontrol, GERÇEK ECB verisi üzerinde
data/cek.mjs         ECB XML -> kurlar.json
web/app.mjs          arayüz (kural bilgisi İÇERMEZ)
```
