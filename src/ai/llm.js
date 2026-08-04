// ============================================================
//  LLM CLIENT - OpenAI-uyumlu istemci (saglayici-bagimsiz)
//  'openai' SDK'sini kullaniyoruz ama baseURL'i .env'den aliyoruz.
//  Boylece AYNI kod Groq / Gemini / Ollama ile calisir (hepsi OpenAI
//  uyumlu /chat/completions ucu sunar). Saglayiciyi degistirmek =
//  .env'deki 3 satiri degistirmek. Kodda tek satir bile degismez.
// ============================================================
const OpenAI = require('openai');
const { LLM_BASE_URL, LLM_API_KEY } = require('../config/config');

const llm = new OpenAI({
  baseURL: LLM_BASE_URL,
  apiKey: LLM_API_KEY || 'missing-key', // bos anahtarda SDK patlamasin; ilk cagride 401 gelir
});

module.exports = llm;
