# 🤖 Hotel AI Concierge (WhatsApp)

Doğal dille konuşulan bir **WhatsApp otel asistanı**. Kullanıcı serbestçe yazar
("hafta sonu Antalya'da 2000 TL altı 4 yıldızlı bir yer bul"), bir **LLM** bu
isteği anlar ve **tool-calling** ile gerçek otel backend'ini (arama/detay/oda)
çağırıp sonucu doğal dille sunar.

> Bu proje, [`Hotel-Commerce-Service`](https://github.com/mertkaya01/Hotel-Commerce-Service)
> backend'ini kullanır. Önceki [kural-tabanlı WhatsApp botunun](https://github.com/mertkaya01/Hotel-Commerce-WhatsApp-Bot)
> **yapay zekâ ajanına dönüştürülmüş** hâlidir.

## Ne öğretiyor / gösteriyor
- **Function / tool calling** — LLM'in kendi başına araç çağırması; projenin kalbi.
- **Agentic loop** — düşün → araç çağır → sonucu gör → tekrar düşün → cevap ver.
- **Sağlayıcı-bağımsız LLM** — OpenAI-uyumlu SDK; Groq / Gemini / Ollama arasında
  sadece `.env` değiştirerek geçiş.
- **Prompt engineering** — sistem promptuyla "uydurma, hep araçla getir" disiplini.
- Katmanlı mimari (transport / AI / state / handler ayrımı).

## Agentic loop (çekirdek fikir)
```
Kullanıcı: "Antalya'da 2000 altı 4 yıldız"
     │
     ▼
[LLM]  ── "searchHotels({city:'Antalya', maxPrice:2000, rating:'FOUR_STAR'})" ──►  [tools.js]
     ▲                                                                                  │
     │                                          GERÇEK backend (GET /api/hotels/search) │
     └────────────  JSON sonuç (otel listesi)  ◄──────────────────────────────────────┘
     │
     ▼
[LLM]  ── doğal dil cevap ──►  WhatsApp:  "3 otel buldum: *X* · Antalya · ⭐4 · 1200 TL'den..."
```
LLM "beyin", hotel API'leri onun "elleri". Kod bu döngüyü `src/ai/agent.js`'te kurar.

## Klasör yapısı
```
index.js                     WhatsApp bağlantısı (whatsapp-web.js) + mesaj dinleme
src/
  config/config.js           .env okuma (API adresleri + LLM ayarları)
  clients/hotelApiClient.js  Hotel backend'e HTTP (arama/detay/oda) + retry
  ai/
    systemPrompt.js          AI'ın karakteri + kuralları
    tools.js                 Araç ŞEMASI (LLM görür) + EXECUTOR (gerçek çağrı)
    llm.js                   OpenAI-uyumlu istemci (Groq/Gemini/Ollama)
    agent.js                 ★ agentic loop (tool-calling döngüsü)
  state/conversationStore.js Kullanıcı bazlı sohbet geçmişi (bellek-içi)
  handlers/messageHandler.js WhatsApp ↔ ajan köprüsü + küçük komutlar
```

## Kurulum
```bash
npm install
cp .env.example .env      # sonra .env'i doldur (aşağıya bak)
npm start                 # QR çıkar -> WhatsApp'tan okut

---
npm run chat              # terminal üzerinde çalıştırma
---
```

### Ücretsiz LLM anahtarı (sıfır maliyet)
1. https://console.groq.com/keys → ücretsiz hesap → **Create API Key**
2. `.env` içine yapıştır:
   ```
   LLM_API_KEY=gsk_...
   ```
   (Groq ücretsiz, hızlı ve OpenAI-uyumlu. Gemini / yerel Ollama için `.env.example`'daki notlara bak.)

## Nasıl test edilir
`npm start` → terminaldeki QR'ı WhatsApp'tan okut → telefonunda **"Kendine mesaj"
(note to self)** sohbetini aç ve yaz. Bot **yalnızca** bu kendi sohbetinde çalışır;
başkalarına, gruplara, kanallara ve durumlara **cevap vermez**. Örnek konuşma:
```
Sen:  merhaba
Bot:  Merhaba! Nasıl bir otel arıyorsun? Şehir söylersen başlayabiliriz 🙂
Sen:  amsterdam'da 5 yıldızlı
Bot:  Amsterdam'da 5 yıldızlı 3 otel buldum: ...
Sen:  ilkinin odalarını göster
Bot:  (getHotelRooms ile) Standart Oda · 2 kişilik · 1200 TL/gece ...
```
Sohbeti sıfırlamak için: `sıfırla`

## Dürüst kısıt
- Rezervasyon şimdilik yok (arama/öneri/detay odaklı v1). Rezervasyon, kimlik
  eşleştirme (pairing/JWT) gerektirir — sonraki sürüm.
- Backend Render ücretsiz planda 15 dk'da uyur; ilk mesaj soğuk başlar (birkaç sn).
- Sohbet geçmişi bellekte; uygulama kapanınca sıfırlanır.

## Sırada (opsiyonel)
- `createReservation` aracı (test hesabı JWT'siyle) → konuşarak rezervasyon.
- Sohbet geçmişini kalıcı yapma (Redis/DB).
- Farklı bir alan için ikinci bir AI bot (aynı iskelet).
