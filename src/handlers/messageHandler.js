// ============================================================
//  MESSAGE HANDLER - WhatsApp mesaji ile AI ajani arasindaki kopru
//  Once bir-iki kucuk komuta bakar (AI'a gitmeden), yoksa mesaji
//  dogrudan ajana yonlendirir. index.js (WhatsApp) burayi cagirir;
//  boylece WhatsApp'a bagimli olmayan, TEST edilebilir bir cekirdek olur.
// ============================================================
const agent = require('../ai/agent');
const store = require('../state/conversationStore');

async function handleMessage(userId, text) {
  const t = (text || '').trim();
  if (!t) return null;

  // Kucuk yerel komut: sohbeti sifirla (AI'a gitmeden)
  if (/^(sifirla|temizle|reset|\/reset)$/i.test(t)) {
    store.reset(userId);
    return 'Sohbeti sifirladim, yeni bir aramaya baslayabiliriz 👋';
  }

  // Diger her sey -> AI ajanina
  return agent.run(userId, t);
}

module.exports = { handleMessage };
