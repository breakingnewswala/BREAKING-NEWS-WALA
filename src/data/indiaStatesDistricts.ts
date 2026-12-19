/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Comprehensive Indian States & Districts Directory (Pure Hindi)
 * Used across Newsroom Editor, QuickNewsModal, and Filters so selecting any state
 * dynamically loads that state's corresponding districts (A–Z sorted).
 */

import { sortDistrictsForDisplay } from '../utils/locationUtils';

export interface IndianStateEntry {
  nameHi: string;
  slug: string;
  districts: string[];
}

export const INDIA_STATES_DISTRICTS: IndianStateEntry[] = [
  {
    nameHi: 'मध्य प्रदेश',
    slug: 'mp',
    districts: [
      'भोपाल', 'इंदौर', 'ग्वालियर', 'जबलपुर',
      'आगर मालवा', 'अलीराजपुर', 'अनूपपुर', 'अशोकनगर', 'बालाघाट', 'बड़वानी',
      'बैतूल', 'भिंड', 'बुरहानपुर', 'छतरपुर', 'छिंदवाड़ा', 'दमोह', 'दतिया',
      'देवास', 'धार', 'डिंडोरी', 'गुना', 'हरदा', 'झाबुआ', 'कटनी',
      'खंडवा (पूर्वी निमाड़)', 'खरगोन (पश्चिम निमाड़)', 'मैहर', 'मंडला', 'मंदसौर',
      'मऊगंज', 'मुरैना', 'नरसिंहपुर', 'नर्मदापुरम', 'नीमच', 'निवाड़ी', 'पन्ना',
      'पांढुर्णा', 'रायसेन', 'राजगढ़', 'रतलाम', 'रीवा', 'सागर', 'सतना', 'सीहोर',
      'सिवनी', 'शहडोल', 'शाजापुर', 'श्योपुर', 'शिवपुरी', 'सीधी', 'सिंगरौली',
      'टीकमगढ़', 'उज्जैन', 'उमरिया', 'विदिशा',
    ],
  },
  {
    nameHi: 'छत्तीसगढ़',
    slug: 'cg',
    districts: [
      'रायपुर', 'बिलासपुर', 'दुर्ग', 'भिलाई', 'कोरबा', 'रायगढ़', 'जगदलपुर (बस्तर)',
      'अंबिकापुर (सरगुजा)', 'राजनांदगांव', 'धमतरी', 'महासमुंद', 'जांजगीर-चांपा',
      'कांकेर', 'दंतेवाड़ा', 'सूरजपुर', 'बलौदाबाजार', 'कवर्धा (कबीरधाम)', 'कोरिया',
    ],
  },
  {
    nameHi: 'उत्तर प्रदेश',
    slug: 'up',
    districts: [
      'लखनऊ', 'कानपुर', 'वाराणसी', 'प्रयागराज', 'आगरा', 'नोएडा (गौतम बुद्ध नगर)',
      'गाजियाबाद', 'मेरठ', 'गोरखपुर', 'अयोध्या', 'झांसी', 'बरेली', 'अलीगढ़',
      'मथुरा', 'सहारनपुर', 'मुरादाबाद', 'ललितपुर', 'चित्रकूट', 'बांदा', 'महोबा',
    ],
  },
  {
    nameHi: 'राजस्थान',
    slug: 'rj',
    districts: [
      'जयपुर', 'जोधपुर', 'उदयपुर', 'कोटा', 'अजमेर', 'बीकानेर', 'अलवर',
      'भरतपुर', 'भीलवाड़ा', 'सीकर', 'पाली', 'झालावाड़', 'चित्तौड़गढ़', 'बांसवाड़ा',
      'बाड़मेर', 'जैसलमेर', 'सवाई माधोपुर',
    ],
  },
  {
    nameHi: 'महाराष्ट्र',
    slug: 'mh',
    districts: [
      'मुंबई', 'पुणे', 'नागपुर', 'नासिक', 'ठाणे', 'छत्रपति संभाजीनगर',
      'अमरावती', 'कोल्हापुर', 'सोलापुर', 'जलगांव', 'अकोला', 'गोंदिया', 'चंद्रपुर',
    ],
  },
  {
    nameHi: 'गुजरात',
    slug: 'gj',
    districts: [
      'अहमदाबाद', 'सूरत', 'वडोदरा', 'राजकोट', 'गांधीनगर', 'भावनगर',
      'जामनगर', 'जूनागढ़', 'कच्छ', 'बनासकांठा', 'आणंद', 'दाहोद', 'भरूच',
    ],
  },
  {
    nameHi: 'बिहार',
    slug: 'br',
    districts: [
      'पटना', 'गया', 'मुजफ्फरपुर', 'भागलपुर', 'दरभंगा', 'पूर्णिया',
      'बेगूसराय', 'आरा (भोजपुर)', 'नालंदा', 'समस्तीपुर', 'सीवान', 'मोतिहारी',
    ],
  },
  {
    nameHi: 'झारखंड',
    slug: 'jh',
    districts: [
      'रांची', 'जमशेदपुर', 'धनबाद', 'बोकारो', 'देवघर', 'हजारीबाग', 'गिरिडीह', 'पलामू',
    ],
  },
  {
    nameHi: 'उत्तराखंड',
    slug: 'uk',
    districts: [
      'देहरादून', 'हरिद्वार', 'नैनीताल', 'ऋषिकेश', 'हल्द्वानी', 'उधम सिंह नगर', 'चमोली', 'उत्तरकाशी', 'अल्मोड़ा',
    ],
  },
  {
    nameHi: 'हरियाणा',
    slug: 'hr',
    districts: [
      'गुरुग्राम', 'फरीदाबाद', 'पंचकूला', 'अंबाला', 'करनाल', 'पानीपत', 'रोहतक', 'हिसार', 'सोनीपत',
    ],
  },
  {
    nameHi: 'पंजाब',
    slug: 'pb',
    districts: [
      'चंडीगढ़', 'अमृतसर', 'लुधियाना', 'जालंधर', 'पटियाला', 'बठिंडा', 'मोहाली', 'पठानकोट',
    ],
  },
  {
    nameHi: 'हिमाचल प्रदेश',
    slug: 'hp',
    districts: [
      'शिमला', 'कांगड़ा', 'धर्मशाला', 'मंडी', 'कुल्लू', 'मनाली', 'सोलन', 'ऊना',
    ],
  },
  {
    nameHi: 'दिल्ली',
    slug: 'delhi',
    districts: [
      'नई दिल्ली', 'मध्य दिल्ली', 'उत्तरी दिल्ली', 'दक्षिणी दिल्ली', 'पूर्वी दिल्ली', 'पश्चिमी दिल्ली',
    ],
  },
  {
    nameHi: 'पश्चिम बंगाल',
    slug: 'wb',
    districts: [
      'कोलकाता', 'हावड़ा', 'दार्जिलिंग', 'सिलीगुड़ी', 'दुर्गापुर', 'आसनसोल', 'मुर्शिदाबाद',
    ],
  },
  {
    nameHi: 'ओडिशा',
    slug: 'od',
    districts: [
      'भुवनेश्वर', 'कटक', 'पुरी', 'राउरकेला', 'संबलपुर', 'बालासोर', 'गंजाम',
    ],
  },
  {
    nameHi: 'तेलंगाना',
    slug: 'ts',
    districts: ['हैदराबाद', 'वारंगल', 'निज़ामाबाद', 'खम्मम', 'करीमनगर'],
  },
  {
    nameHi: 'कर्नाटक',
    slug: 'ka',
    districts: ['बेंगलुरु', 'मैसूर', 'मंगलुरु', 'हुबली-धारवाड़', 'बेलगावी'],
  },
  {
    nameHi: 'तमिलनाडु',
    slug: 'tn',
    districts: ['चेन्नई', 'कोयंबटूर', 'मदुरै', 'तिरुचिरापल्ली', 'सेलम'],
  },
  {
    nameHi: 'असम',
    slug: 'as',
    districts: ['गुवाहाटी (कामरूप)', 'डिब्रूगढ़', 'सिलचर', 'जोरहाट', 'तेजपुर'],
  },
  {
    nameHi: 'जम्मू-कश्मीर',
    slug: 'jk',
    districts: ['श्रीनगर', 'जम्मू', 'अनंतनाग', 'बारामूला', 'उधमपुर'],
  },
  {
    nameHi: 'राष्ट्रीय',
    slug: 'india',
    districts: ['नई दिल्ली', 'मुंबई', 'कोलकाता', 'चेन्नई', 'बेंगलुरु', 'हैदराबाद'],
  },
];

export const INDIAN_STATES_LIST: string[] = INDIA_STATES_DISTRICTS.map((s) => s.nameHi);

/**
 * Returns districts for the chosen state.
 * For मध्य प्रदेश: merges any live MP districts list and enforces Top-4 (भोपाल, इंदौर, ग्वालियर, जबलपुर) + A–Z order.
 * For other states: returns sorted A–Z districts for that state.
 */
export function getDistrictsForState(
  stateName?: string | null,
  fallbackMpDistricts: string[] = []
): string[] {
  const cleanState = String(stateName || 'मध्य प्रदेश').trim();
  const entry = INDIA_STATES_DISTRICTS.find((s) => s.nameHi === cleanState);
  if (cleanState === 'मध्य प्रदेश') {
    const merged = Array.from(
      new Set([...(entry?.districts || []), ...fallbackMpDistricts].filter(Boolean))
    );
    return sortDistrictsForDisplay(merged);
  }
  if (entry) {
    return sortDistrictsForDisplay(entry.districts);
  }
  return sortDistrictsForDisplay(fallbackMpDistricts);
}
