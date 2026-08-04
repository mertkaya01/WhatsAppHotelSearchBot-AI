// ============================================================
//  CLI HARNESS - Ayni AI ajanini TERMINALDEN dene (WhatsApp'siz)
//  Neden? (1) Agent cekirdegi transport'tan BAGIMSIZ; ayni beyni hem
//  WhatsApp hem terminal kullanabilir. (2) WhatsApp Web ara sira kutuphaneyi
//  kirar; bu arayuz her zaman calisir, gelistirirken/gostere iken guvenli.
//  Calistir:  npm run chat   (ya da: node chat.js)
// ============================================================
require('dotenv').config();
const readline = require('readline');
const { handleMessage } = require('./src/handlers/messageHandler');

const USER = 'cli-user'; // sabit tek kullanici (WhatsApp'ta bu, kisinin numarasi olur)

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

console.log('🤖 AI Otel Concierge (CLI)');
console.log('   Cikis: Ctrl+C  ·  Sohbeti sifirla: "sifirla"\n');
process.stdout.write('Sen > ');

rl.on('line', async (line) => {
  const text = line.trim();
  if (!text) return process.stdout.write('Sen > ');

  try {
    const reply = await handleMessage(USER, text);
    console.log('\nBot > ' + reply + '\n');
  } catch (err) {
    console.error('\n[hata]', err.message, '\n');
  }
  process.stdout.write('Sen > ');
});
