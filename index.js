// ============================================================
//  INDEX - Giris noktasi: WhatsApp baglantisi + mesaj dinleme
//  whatsapp-web.js gercek WhatsApp Web'i (Chromium) surer. LocalAuth
//  oturumu diske (.wwebjs_auth/) yazar -> her acilista QR sormaz.
//
//  BU BOT SADECE SENIN "Kendine mesaj" (note to self) SOHBETINDE calisir.
//  Baskalarina, gruplara, kanallara, durumlara CEVAP VERMEZ.
//   - Neden 'message_create' (message degil)? 'message' olayi yalniz
//     BASKASINDAN gelende tetiklenir; kendi yazdiklarin tetiklemez. Kendine
//     mesaj atinca da yakalamak icin 'message_create' dinliyoruz.
//   - Sonsuz dongu korumasi: bot kendi cevabini da 'message_create' olarak
//     gorur. Cevaplarin basina GORUNMEZ bir isaret (BOT_MARKER) koyup, o
//     isaretle baslayan mesajlari isliyoruz gibi degerlendirmeyip atliyoruz.
// ============================================================
require('dotenv').config();
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { handleMessage } = require('./src/handlers/messageHandler');

// Gorunmez isaret (zero-width space, U+200B). Kullanici gormez; bot kendi
// cevabini bununla imzalar ve kendi cevabina cevap vermez (dongu engeli).
const BOT_MARKER = '​';

// Botun kendi kimlikleri (ready'de doldurulur). WhatsApp iki formatta adresler:
//   meId  = kendi numaram   (orn. 9050...@c.us)
//   myLid = kendi @lid'im   (orn. 2056...@lid) - "Kendine mesaj"da ALICI budur.
let meId = null;
let myLid = null;

// Dayaniklilik: yakalanmamis hata/rejection surecin TAMAMINI dusurmesin.
process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', (err && err.message) || err));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', (err && err.message) || err));

const client = new Client({
  authStrategy: new LocalAuth(), // oturumu sakla -> tek seferlik QR
  puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox'] },
});

client.on('qr', (qr) => {
  console.log('\nWhatsApp\'a baglanmak icin QR kodu telefonundan okut');
  console.log('(WhatsApp > Ayarlar > Bagli cihazlar > Cihaz bagla):\n');
  qrcode.generate(qr, { small: true });
});

client.on('ready', async () => {
  meId = (client.info && client.info.wid && client.info.wid._serialized) || null;
  // Kendi @lid kimligimizi WhatsApp store'undan oku (yeni adresleme formati).
  // Kutuphane de ayni cagriyi kullaniyor: WAWebUserPrefsMeUser.getMaybeMeLidUser().
  try {
    myLid = await client.pupPage.evaluate(() => {
      try {
        const u = window.require('WAWebUserPrefsMeUser').getMaybeMeLidUser();
        return u ? (u._serialized || (u.user + '@' + (u.server || 'lid'))) : null;
      } catch (e) {
        return null;
      }
    });
  } catch (e) {
    myLid = null;
  }
  console.log('\n✅ AI Otel Concierge hazir.');
  console.log('   meId:', meId, '| myLid:', myLid);
  console.log('   Telefonunda KENDINE (note to self) mesaj yaz: orn. "amsterdam\'da 5 yildizli bir yer bul"');
});

client.on('auth_failure', (m) => console.error('[whatsapp] kimlik dogrulama hatasi:', m));
client.on('disconnected', (r) => console.warn('[whatsapp] baglanti koptu:', r));

// Guvenli gonderim: cevabi self-chat'e yolla. Once @lid, olmazsa @c.us hedefini
// dene (ID formatindan bagimsiz kalsin); ikisi de olmazsa SADECE logla.
async function safeSend(targets, text) {
  let lastErr;
  for (const t of targets) {
    if (!t) continue;
    try {
      await client.sendMessage(t, BOT_MARKER + text);
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  console.error('[gonderim basarisiz]', lastErr && lastErr.message);
}

// SADECE senin "Kendine mesaj" sohbetin. Baskasina/gruba/duruma cevap YOK.
client.on('message_create', async (msg) => {
  if (!msg.fromMe) return;   // baskasindan gelen -> yok say (istenen: sadece ben)
  if (msg.isStatus) return;  // durum guncellemeleri -> yok say

  const raw = msg.body || '';
  if (raw.startsWith(BOT_MARKER)) return; // botun KENDI cevabi -> dongu engellendi
  const text = raw.trim();
  if (!text) return;

  // Sadece KENDI "Kendine mesaj" sohbetim. WhatsApp kendine-mesajda ALICIYI
  // benim @lid'im olarak yaziyor (bazen @c.us). Baskasina yazdigin mesajlarda
  // alici baska biri oldugu icin bu kontrol onlari otomatik disar. (getChat/
  // getContact yolu @lid'i cozemeyip hata veriyordu; artik kullanmiyoruz.)
  const to = msg.to || '';
  const isSelf = (myLid && to === myLid) || (meId && to === meId);
  if (!isSelf) return;

  console.log(`\n👤 ${text}`);
  try {
    const reply = await handleMessage(msg.from, text);
    if (reply) {
      console.log(`🤖 ${reply.replace(/\n/g, '\n   ')}`); // cok satirli cevabi hizala
      await safeSend([msg.to, msg.from], reply);
    }
  } catch (err) {
    console.error('[hata]', err.message);
    await safeSend([msg.to, msg.from], 'Bir sorun oldu, birazdan tekrar dener misin? 🙏');
  }
});

client.initialize();
