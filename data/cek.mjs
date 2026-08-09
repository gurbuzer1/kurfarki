/* ECB gunluk referans kurlari -> kompakt set.
 * Kaynak: ECB eurofxref, anahtarsiz, kamuya acik.
 *
 * ⚠️ TIRNAK TUZAGI: GUNLUK dosya TEK tirnak (time='...'), GECMIS dosya
 * CIFT tirnak (time="...") kullaniyor. Tek sozdizimine gore yazilan desen
 * digerini SESSIZCE kaciriyor ve "0 gun" donduruyor. Ikisi de kabul edilir.
 */
import fs from 'node:fs';
const KAYNAK = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
const r = await fetch(KAYNAK);
if (!r.ok) throw new Error('ECB HTTP ' + r.status);
const x = await r.text();

const gunler = [...x.matchAll(/<Cube time=["']([\d-]+)["']>([\s\S]*?)<\/Cube>/g)].map((m) => ({
  t: m[1],
  kur: Object.fromEntries(
    [...m[2].matchAll(/currency=["'](\w+)["']\s+rate=["']([\d.]+)["']/g)].map((k) => [k[1], Number(k[2])]),
  ),
}));
if (!gunler.length) throw new Error('ayristirma 0 gun dondu — XML yapisi degismis olabilir');
gunler.sort((a, b) => a.t.localeCompare(b.t));

const paralar = [...new Set(gunler.flatMap((g) => Object.keys(g.kur)))].sort();
const veri = Object.fromEntries(gunler.map((g) => [g.t, g.kur]));
const yol = new URL('./kurlar.json', import.meta.url);
fs.writeFileSync(yol, JSON.stringify({
  cekildi: new Date().toISOString().slice(0, 10),
  kaynak: KAYNAK, taban: 'EUR', paralar,
  ilk: gunler[0].t, son: gunler[gunler.length - 1].t, gun: gunler.length, veri,
}));
console.log('gun:', gunler.length, '| para:', paralar.length,
  '|', gunler[0].t, '->', gunler[gunler.length - 1].t,
  '|', (fs.statSync(yol).size / 1024).toFixed(0), 'KB');
