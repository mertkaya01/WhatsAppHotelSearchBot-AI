// ============================================================
//  CONVERSATION STORE - Sohbet gecmisi (bellek-ici)
//  Her WhatsApp kullanicisi (userId) icin mesaj listesi tutar. LLM'in
//  "hafizasi" budur: onceki mesajlari her cagride geri gonderiyoruz ki
//  baglami hatirlasin ("orada 2 kisilik oda var mi?" -> "orasi" neresi?).
//  Uygulama yeniden baslarsa sifirlanir (v1 icin yeterli; kalici istenirse
//  Redis/DB'ye tasinir).
// ============================================================

const MAX_MESSAGES = 24; // token'i sinirla: son ~24 mesaji tut

const store = new Map();

function get(userId) {
  return store.get(userId) || [];
}

function save(userId, messages) {
  store.set(userId, trim(messages));
}

function reset(userId) {
  store.delete(userId);
}

// Gecmisi kirparken DIKKAT: bir 'assistant(tool_calls)' mesaji ile ona ait
// 'tool' cevaplari BIRBIRINDEN AYRILIRSA API hata verir (yetim tool cevabi).
// Bu yuzden son N mesaji aldiktan sonra, bastaki "yetim" mesajlari atiyoruz:
//  - role='tool' (bagli oldugu arac-cagrisi kesilmis), veya
//  - role='assistant' + tool_calls (cevaplari daha eskide kalmis olabilir).
function trim(messages) {
  let m = messages.slice(-MAX_MESSAGES);
  while (m.length && (m[0].role === 'tool' || (m[0].role === 'assistant' && m[0].tool_calls))) {
    m.shift();
  }
  return m;
}

module.exports = { get, save, reset };
