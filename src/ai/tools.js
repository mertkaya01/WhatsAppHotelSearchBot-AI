// ============================================================
//  TOOLS - LLM'in cagirabilecegi "araclar" (function calling)
//  Iki parca:
//   (1) SEMA (toolSchemas): LLM'e "elinde su araclar var, su parametreleri
//       alir" diye anlatan JSON. LLM SADECE bunu gorur.
//   (2) EXECUTOR (executeTool): arac cagrisini GERCEK backend cagrisina
//       ceviren kod. LLM'in "eli" burasi.
//  Onemli: backend'e GECERLI degerler gitmeli (yanlis enum -> 400). Ayrica
//  LLM'e GERI donen veriyi kucultuyoruz (token tasarrufu + odak).
// ============================================================
const hotelApi = require('../clients/hotelApiClient');

// Backend ile BIREBIR gecerli degerler (HotelRating enum + HotelService sort).
const RATINGS = ['ONE_STAR', 'TWO_STAR', 'THREE_STAR', 'FOUR_STAR', 'FIVE_STAR'];
const SORTS = ['relevance', 'rating_desc', 'rating_asc', 'name_asc', 'name_desc'];

// Yildiz enum'unu (FIVE_STAR) EMOJI'ye cevirir (⭐⭐⭐⭐⭐). Sonuclari LLM'e
// zaten yildiz olarak veriyoruz ki kullaniciya "THREE_STAR" degil "⭐⭐⭐" gostersin.
const STAR_MAP = {
  ONE_STAR: '⭐',
  TWO_STAR: '⭐⭐',
  THREE_STAR: '⭐⭐⭐',
  FOUR_STAR: '⭐⭐⭐⭐',
  FIVE_STAR: '⭐⭐⭐⭐⭐',
};
function ratingToStars(rating) {
  return STAR_MAP[rating] || 'değerlendirilmemiş';
}

// --- (1) SEMA: OpenAI "function calling" formati ---
const toolSchemas = [
  {
    type: 'function',
    function: {
      name: 'searchHotels',
      description:
        'Otelleri filtrelerle arar. Kullanici sehir/ulke/fiyat/yildiz belirttiginde cagir. ' +
        'Sehir/ulke adlari INGILIZCE verilmeli (orn. Istanbul, Amsterdam, Antalya, Turkey, Germany).',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'Sehir adi (Ingilizce), orn. "Antalya"' },
          country: { type: 'string', description: 'Ulke adi (Ingilizce), orn. "Turkey"' },
          minPrice: { type: 'number', description: 'Gecelik minimum fiyat (TL)' },
          maxPrice: { type: 'number', description: 'Gecelik maksimum fiyat (TL)' },
          rating: { type: 'string', enum: RATINGS, description: 'Yildiz sayisi (enum)' },
          sort: { type: 'string', enum: SORTS, description: 'Siralama (varsayilan relevance)' },
          limit: { type: 'integer', description: 'Kac sonuc donsun (varsayilan 5, max 10)' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getHotelDetails',
      description:
        'Tek bir otelin detayini (aciklama, adres, olanaklar) getirir. ' +
        'hotelCode\'u once searchHotels sonucundan al.',
      parameters: {
        type: 'object',
        properties: { hotelCode: { type: 'string', description: 'Otel kodu (searchHotels sonucundan)' } },
        required: ['hotelCode'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getHotelRooms',
      description: 'Bir otelin oda tiplerini ve gecelik fiyatlarini getirir.',
      parameters: {
        type: 'object',
        properties: { hotelCode: { type: 'string', description: 'Otel kodu' } },
        required: ['hotelCode'],
      },
    },
  },
];

// --- (2) EXECUTOR: her arac -> gercek backend cagrisi (kucultulmus sonuc) ---

async function searchHotels(args) {
  const params = {
    city: args.city,
    country: args.country,
    minPrice: args.minPrice,
    maxPrice: args.maxPrice,
    rating: args.rating,
    sort: args.sort,
    size: Math.min(Number(args.limit) || 5, 10),
    page: 0,
  };
  // undefined alanlari at (axios ?city=undefined gondermesin)
  Object.keys(params).forEach((k) => (params[k] === undefined || params[k] === null) && delete params[k]);

  const data = await hotelApi.searchHotels(params);
  return {
    totalResults: data.totalResults,
    shown: (data.hotels || []).length,
    // Sadece ise yarar alanlar (backend DTO: HotelSummary)
    hotels: (data.hotels || []).map((h) => ({
      hotelCode: h.hotelCode,
      name: h.name,
      city: h.cityName,
      country: h.countryName,
      rating: ratingToStars(h.rating),
      minPrice: h.minPrice,
    })),
  };
}

async function getHotelDetails(args) {
  const d = await hotelApi.getHotelByCode(args.hotelCode);
  return {
    hotelCode: d.hotelCode,
    name: d.name,
    city: d.cityName,
    country: d.countryName,
    rating: ratingToStars(d.rating),
    minPrice: d.minPrice,
    address: d.address,
    facilities: d.facilities, // olanaklar (metin)
    // aciklama uzun olabilir -> token icin 500 karaktere kirp
    description: d.description ? String(d.description).slice(0, 500) : undefined,
  };
}

async function getHotelRooms(args) {
  const rooms = await hotelApi.getHotelRooms(args.hotelCode);
  return (rooms || []).map((r) => ({
    roomId: r.id,
    roomType: r.roomType,
    capacity: r.capacity,
    pricePerNight: r.pricePerNight,
  }));
}

const executors = { searchHotels, getHotelDetails, getHotelRooms };

// LLM bir arac cagirinca burasi calisir. Hata olursa PATLAMAK yerine LLM'e
// bir "error" objesi doneriz; model bunu gorup kullaniciya nazik bir sey der.
async function executeTool(name, args) {
  const fn = executors[name];
  if (!fn) return { error: 'bilinmeyen_arac', name };
  try {
    return await fn(args || {});
  } catch (err) {
    const status = err.response && err.response.status;
    return { error: 'arac_hatasi', status: status || null, message: err.message };
  }
}

module.exports = { toolSchemas, executeTool };
