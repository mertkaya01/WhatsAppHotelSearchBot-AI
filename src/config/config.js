// ============================================================
//  CONFIG - Ortam degiskenlerini tek yerden okur (.env)
//  Sir/adres koda GOMULMEZ; hepsi .env'den gelir. Boylece ayni kod
//  farkli ortamlarda (Groq/Gemini/Ollama, local/deploy) calisabilir.
// ============================================================
require('dotenv').config();

function read(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value;
}

const config = {
  HOTEL_API_BASE_URL: read('HOTEL_API_BASE_URL', 'https://hotel-backend-5zna.onrender.com'),
  LLM_BASE_URL: read('LLM_BASE_URL', 'https://api.groq.com/openai/v1'),
  LLM_API_KEY: read('LLM_API_KEY', ''),
  LLM_MODEL: read('LLM_MODEL', 'llama-3.3-70b-versatile'),
};

// Anahtar yoksa erkenden uyar (bot yine acilir ama ilk mesajda anlasilir hata verir).
if (!config.LLM_API_KEY) {
  console.warn('[config] UYARI: LLM_API_KEY bos. .env dosyana ucretsiz Groq anahtarini ekle: https://console.groq.com/keys');
}

module.exports = config;
