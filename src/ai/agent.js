// ============================================================
//  AGENT - Projenin KALBI: "agentic loop" (tool-calling dongusu)
//  Akis:
//   1) [sistem promptu + gecmis] LLM'e gonderilir (arac tanimlariyla).
//   2) LLM ya DUZ METIN cevap verir  ya da  bir ARAC cagirmak ister.
//   3) Arac istediyse: biz araci calistirir, sonucu 'tool' mesaji olarak
//      gecmise ekler, DONGUYU tekrar cagiririz (model artik sonucu gorur).
//   4) LLM duz metin dondugunde: bu nihai cevaptir, donguden cikariz.
//  MAX_STEPS: sonsuz donguye karsi guvenlik (arac->sonuc->arac... en fazla N).
// ============================================================
const llm = require('./llm');
const { LLM_MODEL } = require('../config/config');
const { toolSchemas, executeTool } = require('./tools');
const { buildSystemPrompt } = require('./systemPrompt');
const store = require('../state/conversationStore');

const MAX_STEPS = 5;

// Terminal logu icin arac sonucunu KISA ozetler (dev JSON basmak yerine).
function summarizeResult(result) {
  if (result == null) return 'bos';
  if (result.error) return `hata (${result.error})`;
  if (Array.isArray(result)) return `${result.length} kayit`;
  if (typeof result.totalResults === 'number') return `${result.totalResults} otel bulundu`;
  if (result.name) return result.name;
  return 'tamam';
}

async function run(userId, userText) {
  const history = store.get(userId);
  history.push({ role: 'user', content: userText });

  let finalText = null;

  for (let step = 0; step < MAX_STEPS; step++) {
    // Sistem promptu gecmiste TUTULMAZ; her cagride en basa taze eklenir.
    const messages = [{ role: 'system', content: buildSystemPrompt() }, ...history];

    const completion = await llm.chat.completions.create({
      model: LLM_MODEL,
      messages,
      tools: toolSchemas,
      tool_choice: 'auto', // modele birak: gerek gorurse arac cagirir
      temperature: 0.3, // dusuk = daha tutarli/az uyduran
    });

    const msg = completion.choices[0].message;
    history.push(msg); // modelin cevabini (metin YA DA arac cagrisi) gecmise ekle

    // Arac cagrisi YOKSA -> nihai metin cevap. Donguden cik.
    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      finalText = msg.content;
      break;
    }

    // Arac cagrisi VARSA -> hepsini calistir, sonuclari 'tool' olarak ekle.
    for (const call of msg.tool_calls) {
      let args = {};
      try {
        args = JSON.parse(call.function.arguments || '{}');
      } catch (_) {
        // model bozuk JSON urettiyse bos argumanla devam et
      }
      const result = await executeTool(call.function.name, args);
      console.log(`   🔧 ${call.function.name} ${call.function.arguments} → ${summarizeResult(result)}`);
      history.push({
        role: 'tool',
        tool_call_id: call.id, // hangi cagriya cevap oldugunu API'ye soyler
        content: JSON.stringify(result),
      });
    }
    // dongu basa doner: model artik arac sonuclarini gorup cevap uretir
  }

  store.save(userId, history);

  if (!finalText) {
    // MAX_STEPS'e takildik (nadiren): kullaniciyi bos birakma
    finalText = 'Bu istegi cozerken biraz zorlandim, daha net anlatir misin? 🙏';
  }
  return finalText;
}

module.exports = { run };
