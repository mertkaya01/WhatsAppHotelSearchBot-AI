// ============================================================
//  HOTEL API CLIENT - "Telefon" (transport katmani)
//  Java REST API'ye HTTP istegini FIILEN atan ince katman.
//  Sadece transport'u bilir: baseURL, timeout, endpoint yolu, axios.
//  IS MANTIGI YOK. AI/arac katmani "neden" cagirdigimizi bilir; burasi "nasil".
// ============================================================
const axios = require('axios');
const { HOTEL_API_BASE_URL } = require('../config/config');

const http = axios.create({
  baseURL: HOTEL_API_BASE_URL,
  timeout: 60000, // 60 sn (Render ucretsiz plan uyandirma/yavas ag payi)
  headers: { Accept: 'application/json' },
});

// Gecici hatalari (ag kopmasi / 5xx) otomatik tekrar dener.
// NEDEN: Backend/Solr anlik hickirabilir (ozellikle ucretsiz hosting). Tek
// seferlik hata yuzunden kullaniciya "olmadi" dememek icin 2 kez daha deneriz.
async function withRetry(fn, retries = 2, delayMs = 600) {
  let lastErr;
  for (let deneme = 0; deneme <= retries; deneme++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = err.response && err.response.status;
      const gecici = !status || status >= 500; // ag hatasi ya da 5xx tekrarlanabilir
      if (!gecici || deneme === retries) break; // 4xx ise ya da hak bittiyse dur
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

// GET /api/hotels/search — filtrelerle otel arar. params Java @RequestParam'lara birebir uyar.
// Doner: HotelSearchResponse { hotels[], totalResults, page, size, facets }
async function searchHotels(params) {
  const response = await withRetry(() => http.get('/api/hotels/search', { params }));
  return response.data;
}

// GET /api/hotels/{hotelCode} — tek otel detayi (HotelDetailResponse)
async function getHotelByCode(hotelCode) {
  const response = await withRetry(() => http.get(`/api/hotels/${encodeURIComponent(hotelCode)}`));
  return response.data;
}

// GET /api/hotels/{hotelCode}/rooms — otelin odalari (List<RoomResponse>)
async function getHotelRooms(hotelCode) {
  const response = await withRetry(() => http.get(`/api/hotels/${encodeURIComponent(hotelCode)}/rooms`));
  return response.data;
}

module.exports = { searchHotels, getHotelByCode, getHotelRooms };
