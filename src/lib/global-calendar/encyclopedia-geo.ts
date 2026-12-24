import {
  INDIA_STATES_AND_UTS,
  resolveCountryCode,
  resolveCountryFromText,
  SEED_COUNTRIES,
  TAMIL_NADU_DISTRICTS,
  US_MAJOR_STATES,
} from "@/lib/global-calendar/geography-seed";

export interface GeoContext {
  countryCode: string | null;
  admin1Code: string | null;
  stateOrProvince: string | null;
  district: string | null;
  locality: string | null;
}

export type Volume = "V1" | "V2" | "V3" | "V4";

export function emptyGeo(countryCode: string | null = null): GeoContext {
  return {
    countryCode,
    admin1Code: null,
    stateOrProvince: null,
    district: null,
    locality: null,
  };
}

export function geoForCountry(countryCode: string | null): GeoContext {
  return emptyGeo(countryCode);
}

export function withGeo(
  countryCode: string | null,
  extra: Partial<Omit<GeoContext, "countryCode">> = {}
): GeoContext {
  return {
    countryCode,
    admin1Code: extra.admin1Code ?? null,
    stateOrProvince: extra.stateOrProvince ?? null,
    district: extra.district ?? null,
    locality: extra.locality ?? null,
  };
}

export const COUNTRY_TIMEZONES: Record<string, string> = Object.fromEntries(
  SEED_COUNTRIES.map((c) => [c.code, c.default_timezone])
);

function titleCaseName(raw: string): string {
  // Use Unicode-aware letter detection so accented characters inside words are
  // not treated as separate words by JavaScript's ASCII-only \b boundary.
  return raw
    .toLowerCase()
    .replace(/(^|[^\p{L}\p{N}])(\p{L})/gu, (_, prefix: string, letter: string) => `${prefix}${letter.toUpperCase()}`);
}

const US_STATE_MAP: Record<string, { code: string; name: string }> = {};
for (const s of US_MAJOR_STATES) {
  US_STATE_MAP[s.name.toUpperCase()] = s;
}
US_STATE_MAP["GEORGIA (USA)"] = { code: "GA", name: "Georgia" };
US_STATE_MAP["WASHINGTON STATE"] = { code: "WA", name: "Washington" };

const CA_PROVINCES: Record<string, { code: string; name: string }> = {
  "BRITISH COLUMBIA": { code: "BC", name: "British Columbia" },
  MANITOBA: { code: "MB", name: "Manitoba" },
  "NEW BRUNSWICK": { code: "NB", name: "New Brunswick" },
  "NOVA SCOTIA": { code: "NS", name: "Nova Scotia" },
  ONTARIO: { code: "ON", name: "Ontario" },
  "PRINCE EDWARD ISLAND": { code: "PE", name: "Prince Edward Island" },
  QUEBEC: { code: "QC", name: "Quebec" },
  SASKATCHEWAN: { code: "SK", name: "Saskatchewan" },
  "NORTHWEST TERRITORIES": { code: "NT", name: "Northwest Territories" },
  NUNAVUT: { code: "NU", name: "Nunavut" },
  YUKON: { code: "YT", name: "Yukon" },
  "NEWFOUNDLAND AND LABRADOR": { code: "NL", name: "Newfoundland and Labrador" },
  ALBERTA: { code: "AB", name: "Alberta" },
};

const AU_STATES: Record<string, { code: string; name: string }> = {
  "NEW SOUTH WALES": { code: "NSW", name: "New South Wales" },
  VICTORIA: { code: "VIC", name: "Victoria" },
  QUEENSLAND: { code: "QLD", name: "Queensland" },
  "SOUTH AUSTRALIA": { code: "SA", name: "South Australia" },
  "WESTERN AUSTRALIA": { code: "WA", name: "Western Australia" },
  TASMANIA: { code: "TAS", name: "Tasmania" },
  "NORTHERN TERRITORY": { code: "NT", name: "Northern Territory" },
  "AUSTRALIAN CAPITAL TERRITORY": { code: "ACT", name: "Australian Capital Territory" },
};

const JP_PREFECTURES: Record<string, { code: string; name: string }> = {
  HOKKAIDO: { code: "HKD", name: "Hokkaido" },
  IWATE: { code: "IWT", name: "Iwate" },
  MIYAGI: { code: "MYG", name: "Miyagi" },
  YAMAGATA: { code: "YGT", name: "Yamagata" },
  FUKUSHIMA: { code: "FKS", name: "Fukushima" },
  TOCHIGI: { code: "TCG", name: "Tochigi" },
  GUNMA: { code: "GNM", name: "Gunma" },
  SAITAMA: { code: "STM", name: "Saitama" },
  CHIBA: { code: "CHB", name: "Chiba" },
  TOKYO: { code: "TKY", name: "Tokyo" },
  KANAGAWA: { code: "KNG", name: "Kanagawa" },
  SHIGA: { code: "SHG", name: "Shiga" },
  MIE: { code: "MIE", name: "Mie" },
  NARA: { code: "NAR", name: "Nara" },
  SHIMANE: { code: "SMN", name: "Shimane" },
  OKAYAMA: { code: "OKY", name: "Okayama" },
  TOTTORI: { code: "TTR", name: "Tottori" },
  SAGA: { code: "SAG", name: "Saga" },
  OITA: { code: "OIT", name: "Oita" },
  MIYAZAKI: { code: "MYZ", name: "Miyazaki" },
  KAGOSHIMA: { code: "KGS", name: "Kagoshima" },
  YAMAGUCHI: { code: "YMG", name: "Yamaguchi" },
};

const KR_REGIONS: Record<string, { code: string; name: string }> = {
  "SEOUL SPECIAL CITY": { code: "KR-11", name: "Seoul" },
  "BUSAN METROPOLITAN CITY": { code: "KR-26", name: "Busan" },
  "DAEGU METROPOLITAN CITY": { code: "KR-27", name: "Daegu" },
  "INCHEON METROPOLITAN CITY": { code: "KR-28", name: "Incheon" },
  "GWANGJU METROPOLITAN CITY": { code: "KR-29", name: "Gwangju" },
  "GYEONGGI PROVINCE": { code: "KR-41", name: "Gyeonggi Province" },
  "GANGWON SPECIAL SELF-GOVERNING PROVINCE": { code: "KR-42", name: "Gangwon Province" },
  "CHUNGCHEONGBUK-DO": { code: "KR-43", name: "Chungcheongbuk-do" },
  "CHUNGCHEONGNAM-DO": { code: "KR-44", name: "Chungcheongnam-do" },
  "JEOLLABUK-DO / JEONBUK SPECIAL SELF-GOVERNING PROVINCE": {
    code: "KR-45",
    name: "Jeonbuk State",
  },
  "JEOLLANAM-DO": { code: "KR-46", name: "Jeollanam-do" },
  "GYEONGSANGBUK-DO": { code: "KR-47", name: "Gyeongsangbuk-do" },
  "GYEONGSANGNAM-DO": { code: "KR-48", name: "Gyeongsangnam-do" },
  "JEJU SPECIAL SELF-GOVERNING PROVINCE": { code: "KR-49", name: "Jeju" },
};

const MY_REGIONS: Record<string, { code: string; name: string }> = {
  JOHOR: { code: "JHR", name: "Johor" },
  KEDAH: { code: "KDH", name: "Kedah" },
  KELANTAN: { code: "KTN", name: "Kelantan" },
  MELAKA: { code: "MLK", name: "Melaka" },
  "NEGERI SEMBILAN": { code: "NSN", name: "Negeri Sembilan" },
  PAHANG: { code: "PHG", name: "Pahang" },
  PENANG: { code: "PNG", name: "Penang" },
  PERAK: { code: "PRK", name: "Perak" },
  PERLIS: { code: "PLS", name: "Perlis" },
  SABAH: { code: "SBH", name: "Sabah" },
  SARAWAK: { code: "SWK", name: "Sarawak" },
  SELANGOR: { code: "SGR", name: "Selangor" },
  TERENGGANU: { code: "TRG", name: "Terengganu" },
  "KUALA LUMPUR / PUTRAJAYA / LABUAN": {
    code: "KUL",
    name: "Kuala Lumpur / Putrajaya / Labuan",
  },
};

const IN_STATE_MAP: Record<string, { code: string; name: string }> = {};
for (const s of INDIA_STATES_AND_UTS) {
  IN_STATE_MAP[s.name.toUpperCase()] = { code: s.code, name: s.name };
}
IN_STATE_MAP["ORISSA"] = { code: "OR", name: "Odisha" };
IN_STATE_MAP["PONDICHERRY"] = { code: "PY", name: "Puducherry" };
IN_STATE_MAP["UTTARANCHAL"] = { code: "UT", name: "Uttarakhand" };
IN_STATE_MAP["TELENGANA"] = { code: "TG", name: "Telangana" };
IN_STATE_MAP["DADRA AND NAGAR HAVELI AND DAMAN AND DIU"] = {
  code: "DN",
  name: "Dadra and Nagar Haveli and Daman and Diu",
};
IN_STATE_MAP["JAMMU & KASHMIR"] = { code: "JK", name: "Jammu and Kashmir" };

const TN_DISTRICT_ALIASES: Record<string, string> = {
  KANNIYAKUMARI: "Kanyakumari",
  "THE NILGIRIS": "Nilgiris",
  NILGIRIS: "Nilgiris",
  THIRUVARUR: "Tiruvarur",
  TIRUCHIRAPPALLI: "Tiruchirappalli",
  TRICHY: "Tiruchirappalli",
  TIRUPATHUR: "Tirupattur",
  TIRUPATTUR: "Tirupattur",
  VILUPPURAM: "Villupuram",
  VILLUPURAM: "Villupuram",
  THOOTHUKUDI: "Thoothukudi",
  TUTICORIN: "Thoothukudi",
  KANCHEEPURAM: "Kanchipuram",
  KANCHIPURAM: "Kanchipuram",
};
const TN_DISTRICT_MAP: Record<string, { code: string; name: string }> = {};
for (const d of TAMIL_NADU_DISTRICTS) {
  TN_DISTRICT_MAP[d.name.toUpperCase()] = d;
}
for (const [alias, name] of Object.entries(TN_DISTRICT_ALIASES)) {
  const hit = TN_DISTRICT_MAP[name.toUpperCase()];
  if (hit) TN_DISTRICT_MAP[alias] = hit;
}

function tnDistrictGeo(rawHeading: string): GeoContext | null {
  const cleaned = rawHeading
    .replace(/[’‘]/g, "'")
    .replace(/\s+—\s+ADDITIONAL LOCAL LEADS.*$/i, "")
    .replace(/\s+—\s+ADDITIONAL DETAIL BEYOND VERSION 1.*$/i, "")
    .replace(/\s*\(KOOVAGAM REMOVED\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  const hit = TN_DISTRICT_MAP[cleaned];
  if (!hit) return null;
  return withGeo("IN", {
    admin1Code: "TN",
    stateOrProvince: "Tamil Nadu",
    district: hit.name,
  });
}

function inStateGeo(rawHeading: string): GeoContext | null {
  const cleaned = rawHeading
    .replace(/\s+—\s+ADDITIONS.*$/i, "")
    .replace(/\s+—\s+ADDITIONAL.*$/i, "")
    .replace(/\s*\((?:UT|NCT)\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  const hit = IN_STATE_MAP[cleaned];
  if (!hit) return null;
  return withGeo("IN", {
    admin1Code: hit.code,
    stateOrProvince: hit.name,
  });
}

const V3_LOCALITY_HEADINGS: Record<string, GeoContext> = {};
function addV3(heading: string, geo: GeoContext): void {
  V3_LOCALITY_HEADINGS[heading.toUpperCase()] = geo;
}

// K — North America
addV3("ALASKA", withGeo("US", { admin1Code: "AK", stateOrProvince: "Alaska" }));
addV3("HAWAII", withGeo("US", { admin1Code: "HI", stateOrProvince: "Hawaii" }));
addV3("ALBERTA", withGeo("CA", { admin1Code: "AB", stateOrProvince: "Alberta" }));
addV3(
  "NEWFOUNDLAND AND LABRADOR",
  withGeo("CA", { admin1Code: "NL", stateOrProvince: "Newfoundland and Labrador" })
);
addV3("OAXACA", withGeo("MX", { stateOrProvince: "Oaxaca" }));
addV3("JALISCO", withGeo("MX", { stateOrProvince: "Jalisco" }));
addV3("CHIAPAS", withGeo("MX", { stateOrProvince: "Chiapas" }));
addV3("PUEBLA", withGeo("MX", { stateOrProvince: "Puebla" }));
addV3("VERACRUZ", withGeo("MX", { stateOrProvince: "Veracruz" }));

// L — Latin America
addV3("AMAZONAS — PARINTINS AND MANAUS", withGeo("BR", { stateOrProvince: "Amazonas", locality: "Parintins / Manaus" }));
addV3("PARÁ — BELÉM AND ISLAND MUNICIPALITIES", withGeo("BR", { stateOrProvince: "Pará", locality: "Belém and island municipalities" }));
addV3("PARAÍBA", withGeo("BR", { stateOrProvince: "Paraíba" }));
addV3("PERNAMBUCO", withGeo("BR", { stateOrProvince: "Pernambuco" }));
addV3("MARANHÃO", withGeo("BR", { stateOrProvince: "Maranhão" }));
addV3("SANTA CATARINA", withGeo("BR", { stateOrProvince: "Santa Catarina" }));
addV3("BAHIA", withGeo("BR", { stateOrProvince: "Bahia" }));
addV3("RIO DE JANEIRO", withGeo("BR", { stateOrProvince: "Rio de Janeiro" }));
addV3("RIO GRANDE DO NORTE", withGeo("BR", { stateOrProvince: "Rio Grande do Norte" }));
addV3("GOIÁS", withGeo("BR", { stateOrProvince: "Goiás" }));
addV3("CÓRDOBA PROVINCE", withGeo("AR", { stateOrProvince: "Córdoba" }));
addV3("MENDOZA PROVINCE", withGeo("AR", { stateOrProvince: "Mendoza" }));
addV3("BUENOS AIRES CITY", withGeo("AR", { stateOrProvince: "Buenos Aires", locality: "Buenos Aires City" }));
addV3("CATAMARCA PROVINCE", withGeo("AR", { stateOrProvince: "Catamarca" }));
addV3("PUNO DEPARTMENT — ADDITIONAL LOCAL RECORDS", withGeo("PE", { stateOrProvince: "Puno" }));
addV3("CUSCO DEPARTMENT — ADDITIONAL LOCAL RECORDS", withGeo("PE", { stateOrProvince: "Cusco" }));
addV3("ICA DEPARTMENT", withGeo("PE", { stateOrProvince: "Ica" }));
addV3("LA LIBERTAD DEPARTMENT — OTUZCO", withGeo("PE", { stateOrProvince: "La Libertad", locality: "Otuzco" }));
addV3("AREQUIPA DEPARTMENT", withGeo("PE", { stateOrProvince: "Arequipa" }));
addV3("CAJAMARCA DEPARTMENT", withGeo("PE", { stateOrProvince: "Cajamarca" }));
addV3("AYACUCHO DEPARTMENT", withGeo("PE", { stateOrProvince: "Ayacucho" }));
addV3("POTOSÍ DEPARTMENT — SAN PEDRO DE MACHA, PROVINCE OF CHAYANTA", withGeo("BO", { stateOrProvince: "Potosí", district: "Chayanta", locality: "San Pedro de Macha" }));
addV3("POTOSÍ DEPARTMENT — POTOSÍ CITY", withGeo("BO", { stateOrProvince: "Potosí", locality: "Potosí City" }));
addV3("LA PAZ DEPARTMENT — LA PAZ CITY", withGeo("BO", { stateOrProvince: "La Paz", locality: "La Paz City" }));

// M — Europe
addV3("GALICIA — VARIOUS MUNICIPALITIES", withGeo("ES", { stateOrProvince: "Galicia" }));
addV3("TUSCANY — SIENA", withGeo("IT", { stateOrProvince: "Tuscany", locality: "Siena" }));
addV3("VENETO — VENICE", withGeo("IT", { stateOrProvince: "Veneto", locality: "Venice" }));
addV3("SICILY — NOTO", withGeo("IT", { stateOrProvince: "Sicily", locality: "Noto" }));
addV3("CAMPANIA — NAPLES", withGeo("IT", { stateOrProvince: "Campania", locality: "Naples" }));
addV3("LOMBARDY — CREMONA", withGeo("IT", { stateOrProvince: "Lombardy", locality: "Cremona" }));
addV3("AUVERGNE-RHÔNE-ALPES — LYON", withGeo("FR", { stateOrProvince: "Auvergne-Rhône-Alpes", locality: "Lyon" }));
addV3("PROVENCE — AVIGNON", withGeo("FR", { stateOrProvince: "Provence", locality: "Avignon" }));
addV3("ALSACE — STRASBOURG", withGeo("FR", { stateOrProvince: "Alsace", locality: "Strasbourg" }));
addV3("FINLAND — SAVONLINNA, SOUTH SAVO", withGeo("FI", { stateOrProvince: "South Savo", locality: "Savonlinna" }));
addV3("LUXEMBOURG — ECHTERNACH", withGeo("LU", { locality: "Echternach" }));

// N — Africa
addV3("KEBBI STATE — ARGUNGU", withGeo("NG", { stateOrProvince: "Kebbi State", locality: "Argungu" }));
addV3("OGUN STATE — IJEBU-ODE", withGeo("NG", { stateOrProvince: "Ogun State", locality: "Ijebu-Ode" }));
addV3("CROSS RIVER STATE — CALABAR", withGeo("NG", { stateOrProvince: "Cross River State", locality: "Calabar" }));
addV3("ANAMBRA STATE — ONITSHA", withGeo("NG", { stateOrProvince: "Anambra State", locality: "Onitsha" }));
addV3("ENUGU STATE — ENUGU AND IGBO COMMUNITIES", withGeo("NG", { stateOrProvince: "Enugu State", locality: "Enugu" }));
addV3("ABIA AND IMO STATES — IGBO COMMUNITIES", withGeo("NG", { stateOrProvince: "Abia and Imo States" }));
addV3("BENUE STATE — OJU / OBI", withGeo("NG", { stateOrProvince: "Benue State", locality: "Oju / Obi" }));
addV3("ILE-IFE, OSUN STATE", withGeo("NG", { stateOrProvince: "Osun State", locality: "Ile-Ife" }));
addV3("ONDO STATE — OWO", withGeo("NG", { stateOrProvince: "Ondo State", locality: "Owo" }));
addV3("BAYELSA STATE — NIGER DELTA COMMUNITIES", withGeo("NG", { stateOrProvince: "Bayelsa State", locality: "Niger Delta communities" }));
addV3("EDO STATE — BENIN AND COMMUNITY CENTRES", withGeo("NG", { stateOrProvince: "Edo State", locality: "Benin City" }));
addV3("CENTRAL REGION — AGONA SWEDRU / AGONA NYAKROM", withGeo("GH", { stateOrProvince: "Central Region", locality: "Agona Swedru / Agona Nyakrom" }));
addV3("CENTRAL REGION — EWUTU", withGeo("GH", { stateOrProvince: "Central Region", locality: "Ewutu" }));
addV3("UPPER WEST REGION — LAWRA", withGeo("GH", { stateOrProvince: "Upper West Region", locality: "Lawra" }));
addV3("EASTERN REGION — AKROPONG-AKWAPIM", withGeo("GH", { stateOrProvince: "Eastern Region", locality: "Akropong-Akwapim" }));
addV3("WESTERN REGION — NZEMA COMMUNITIES", withGeo("GH", { stateOrProvince: "Western Region", locality: "Nzema communities" }));
addV3("GREATER ACCRA REGION — ODUMASE KROBO", withGeo("GH", { stateOrProvince: "Greater Accra Region", locality: "Odumase Krobo" }));
addV3("BONO / AHAFO AREA — WENCHI / TEKYIMAN", withGeo("GH", { stateOrProvince: "Bono / Ahafo Area", locality: "Wenchi / Tekyiman" }));
addV3("BONO AREA — NCHIRAA", withGeo("GH", { stateOrProvince: "Bono Area", locality: "Nchiraa" }));
addV3("UPPER EAST REGION — SANDEMA", withGeo("GH", { stateOrProvince: "Upper East Region", locality: "Sandema" }));
addV3("VOLTA REGION — VE TRADITIONAL AREA", withGeo("GH", { stateOrProvince: "Volta Region", locality: "Ve Traditional Area" }));
addV3("VOLTA REGION — LOLOBI-KUMASI", withGeo("GH", { stateOrProvince: "Volta Region", locality: "Lolobi-Kumasi" }));
addV3("EASTERN PROVINCE — CHIPATA / NGONI COMMUNITIES", withGeo("ZM", { stateOrProvince: "Eastern Province", locality: "Chipata / Ngoni communities" }));
addV3("SOUTHERN PROVINCE — TONGA COMMUNITIES", withGeo("ZM", { stateOrProvince: "Southern Province", locality: "Tonga communities" }));
addV3("ZANZIBAR — STONE TOWN", withGeo("TZ", { stateOrProvince: "Zanzibar", locality: "Stone Town" }));
addV3("FREE STATE — BLOEMFONTEIN", withGeo("ZA", { stateOrProvince: "Free State", locality: "Bloemfontein" }));

// O — Asia and Pacific
addV3("PUNJAB PROVINCE — BAHAWALPUR / RAHIM YAR KHAN / BAHAWALNAGAR", withGeo("PK", { stateOrProvince: "Punjab", locality: "Bahawalpur / Rahim Yar Khan / Bahawalnagar" }));
addV3("SINDH PROVINCE — MIRPURKHAS", withGeo("PK", { stateOrProvince: "Sindh", locality: "Mirpurkhas" }));
addV3("BALOCHISTAN PROVINCE — SIBI", withGeo("PK", { stateOrProvince: "Balochistan", locality: "Sibi" }));
addV3("GILGIT-BALTISTAN / KHYBER PAKHTUNKHWA — SHANDUR PASS", withGeo("PK", { stateOrProvince: "Gilgit-Baltistan / Khyber Pakhtunkhwa", locality: "Shandur Pass" }));
addV3("SINDH — SEHWAN SHARIF", withGeo("PK", { stateOrProvince: "Sindh", locality: "Sehwan Sharif" }));
addV3("PUNJAB — UCH SHARIF AND MULTAN", withGeo("PK", { stateOrProvince: "Punjab", locality: "Uch Sharif and Multan" }));
addV3("PUNJAB — LAHORE", withGeo("PK", { stateOrProvince: "Punjab", locality: "Lahore" }));
addV3("SINDH — KARACHI", withGeo("PK", { stateOrProvince: "Sindh", locality: "Karachi" }));
addV3("SIKKIM — LEPCHA, BHUTIA AND GURUNG COMMUNITY CALENDARS", withGeo("IN", { admin1Code: "SK", stateOrProvince: "Sikkim" }));
addV3("KERALA — PATHANAMTHITTA DISTRICT / ARANMULA", withGeo("IN", { admin1Code: "KL", stateOrProvince: "Kerala", district: "Pathanamthitta", locality: "Aranmula" }));
addV3("KERALA — ERNAKULAM DISTRICT / KOCHI", withGeo("IN", { admin1Code: "KL", stateOrProvince: "Kerala", district: "Ernakulam", locality: "Kochi" }));
addV3("SRI LANKA — COLOMBO DISTRICT", withGeo("LK", { stateOrProvince: "Western Province", district: "Colombo", locality: "Colombo" }));
addV3("BALI PROVINCE", withGeo("ID", { stateOrProvince: "Bali" }));
addV3("WEST JAVA — BANDUNG AND SURROUNDING COMMUNITIES", withGeo("ID", { stateOrProvince: "West Java", locality: "Bandung" }));
addV3("NORTH SUMATRA — LAKE TOBA REGION", withGeo("ID", { stateOrProvince: "North Sumatra", locality: "Lake Toba" }));
addV3("ANGONO, RIZAL PROVINCE", withGeo("PH", { stateOrProvince: "Rizal", locality: "Angono" }));
addV3("LEGAZPI CITY, ALBAY", withGeo("PH", { stateOrProvince: "Albay", locality: "Legazpi City" }));
addV3("TACLOBAN CITY, LEYTE", withGeo("PH", { stateOrProvince: "Leyte", locality: "Tacloban City" }));
addV3("YUNNAN — DALI AND OTHER BAI COMMUNITIES", withGeo("CN", { stateOrProvince: "Yunnan", locality: "Dali" }));
addV3("YUNNAN — DEHONG AND XISHUANGBANNA DAI COMMUNITIES", withGeo("CN", { stateOrProvince: "Yunnan", locality: "Dehong / Xishuangbanna" }));
addV3("GUIZHOU — KAILI AND MIAO COMMUNITIES", withGeo("CN", { stateOrProvince: "Guizhou", locality: "Kaili" }));
addV3("GUANGXI — ZHUANG COMMUNITIES", withGeo("CN", { stateOrProvince: "Guangxi" }));
addV3("HOKKAIDO — SAPPORO", withGeo("JP", { admin1Code: "HKD", stateOrProvince: "Hokkaido", locality: "Sapporo" }));
addV3("TOKYO METROPOLITAN AREA — TOKYO", withGeo("JP", { admin1Code: "TKY", stateOrProvince: "Tokyo", locality: "Tokyo" }));
addV3("NARA PREFECTURE — NARA CITY", withGeo("JP", { admin1Code: "NAR", stateOrProvince: "Nara", locality: "Nara City" }));
addV3("SAGA PREFECTURE — SAGA CITY", withGeo("JP", { admin1Code: "SAG", stateOrProvince: "Saga", locality: "Saga City" }));
addV3("KAGOSHIMA PREFECTURE — KAGOSHIMA CITY", withGeo("JP", { admin1Code: "KGS", stateOrProvince: "Kagoshima", locality: "Kagoshima City" }));
addV3("TOTTORI PREFECTURE — TOTTORI CITY", withGeo("JP", { admin1Code: "TTR", stateOrProvince: "Tottori", locality: "Tottori City" }));
addV3("YAMAGUCHI PREFECTURE — YAMAGUCHI CITY", withGeo("JP", { admin1Code: "YMG", stateOrProvince: "Yamaguchi", locality: "Yamaguchi City" }));
addV3("PAPUA NEW GUINEA — PROVINCE AND COMMUNITY LEVEL", withGeo("PG"));
addV3("FIJI — VITI LEVU AND VANUA LEVU COMMUNITIES", withGeo("FJ"));
addV3("NEW ZEALAND — MĀORI IWI / MARAE COMMUNITY EVENTS", withGeo("NZ"));
addV3("BHUTAN — PUNAKHA DZONGKHAG / PUNAKHA DZONG", withGeo("BT", { stateOrProvince: "Punakha Dzongkhag", locality: "Punakha Dzong" }));
addV3("NEPAL — KATHMANDU VALLEY / KATHMANDU, LALITPUR AND BHAKTAPUR", withGeo("NP", { stateOrProvince: "Kathmandu Valley", locality: "Kathmandu, Lalitpur and Bhaktapur" }));
addV3("THAILAND — LOEI PROVINCE / DAN SAI DISTRICT", withGeo("TH", { stateOrProvince: "Loei Province", district: "Dan Sai" }));
addV3("LAOS — VIENTIANE CAPITAL / PHA THAT LUANG", withGeo("LA", { stateOrProvince: "Vientiane Capital", locality: "Pha That Luang" }));
addV3("OROMIA REGION — BISHOFTU (HORA HARSADI) AND ADDIS ABABA (HORA FINFINNE)", withGeo("ET", { stateOrProvince: "Oromia Region / Addis Ababa", locality: "Bishoftu and Addis Ababa" }));

const MONTH_HEADING_RE =
  /^(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)(?:\s+[—–-]\s+.*)?$/;

export type HeadingResolution =
  | { kind: "context"; geo: GeoContext }
  | { kind: "meta"; geo?: Partial<GeoContext> }
  | null;

export function isSkippedSection(volume: Volume, section: string): boolean {
  const base = section.split("-")[0] ?? section;
  if (volume === "V1") return ["G", "H", "I", "J"].includes(base.charAt(0));
  if (volume === "V2") return ["F2", "G2", "H2", "I2"].includes(base);
  if (volume === "V3") return ["P", "Q", "R", "S"].includes(base.charAt(0));
  if (volume === "V4") return ["W", "X", "Y", "Z"].includes(base.charAt(0));
  return false;
}

export function resolveHeading(
  volume: Volume,
  section: string,
  rawHeading: string,
  prev: GeoContext
): HeadingResolution {
  const h = rawHeading
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  const hu = h.toUpperCase();

  if (MONTH_HEADING_RE.test(hu)) {
    return { kind: "meta" };
  }
  if (
    /^(ADDITIONAL RECURRING WEEKS AND MONTHS|E2 DATE AND LOCALITY CORRECTIONS|KEY OBSERVANCES|ADDITIONAL FESTIVAL CYCLES|DATE CONVENTIONS)/.test(
      hu
    )
  ) {
    if (hu.startsWith("E2 DATE")) {
      return {
        kind: "meta",
        geo: { countryCode: "IN", admin1Code: "TN", stateOrProvince: "Tamil Nadu" },
      };
    }
    return { kind: "meta" };
  }
  if (/^[A-Z ]+\s+—\s+ADDITIONAL COUNTRY CALENDARS$/.test(hu)) {
    return { kind: "meta", geo: { countryCode: null } };
  }

  // V3 K–O locality headings
  if (volume === "V3" && /^[K-O]/.test(section)) {
    const mapped = V3_LOCALITY_HEADINGS[hu];
    if (mapped) return { kind: "context", geo: mapped };
  }

  // V1
  if (volume === "V1") {
    if (section === "C") {
      const code = resolveCountryCode(h);
      if (code) return { kind: "context", geo: geoForCountry(code) };
    }
    if (section === "D3") {
      const state = inStateGeo(h);
      if (state) return { kind: "context", geo: state };
    }
    if (section === "E3") {
      const district = tnDistrictGeo(h);
      if (district) return { kind: "context", geo: district };
    }
    if (section === "F") {
      if (hu.startsWith("UNITED STATES")) return { kind: "context", geo: geoForCountry("US") };
      if (hu.startsWith("CANADA")) return { kind: "context", geo: geoForCountry("CA") };
      if (hu.startsWith("AUSTRALIA")) return { kind: "context", geo: geoForCountry("AU") };
      if (hu.startsWith("JAPAN")) return { kind: "context", geo: geoForCountry("JP") };
      if (
        /^(EUROPE|AFRICA|LATIN AMERICA|EAST AND SOUTHEAST ASIA)\s+—/.test(hu)
      ) {
        return { kind: "context", geo: emptyGeo(null) };
      }
    }
  }

  // V2
  if (volume === "V2") {
    if (section === "C2-A") {
      const hit = US_STATE_MAP[hu];
      if (hit) {
        return {
          kind: "context",
          geo: withGeo("US", { admin1Code: hit.code, stateOrProvince: hit.name }),
        };
      }
    }
    if (section === "C2-B") {
      const hit = CA_PROVINCES[hu];
      if (hit) {
        return {
          kind: "context",
          geo: withGeo("CA", { admin1Code: hit.code, stateOrProvince: hit.name }),
        };
      }
    }
    if (section === "C2-C") {
      const hit = AU_STATES[hu];
      if (hit) {
        return {
          kind: "context",
          geo: withGeo("AU", { admin1Code: hit.code, stateOrProvince: hit.name }),
        };
      }
    }
    if (section === "C2-D") {
      if (hu.startsWith("NORDIC REGION")) return { kind: "context", geo: emptyGeo(null) };
      const code = resolveCountryCode(h);
      if (code) return { kind: "context", geo: geoForCountry(code) };
    }
    if (section === "C2-E" || section === "C2-F") {
      const code = resolveCountryCode(h);
      if (code) return { kind: "context", geo: geoForCountry(code) };
    }
    if (section === "C3") {
      if (hu.startsWith("SOUTH KOREA")) return { kind: "context", geo: geoForCountry("KR") };
      if (hu.startsWith("MALAYSIA")) return { kind: "context", geo: geoForCountry("MY") };
      if (hu.startsWith("SRI LANKA")) return { kind: "context", geo: geoForCountry("LK") };
      if (hu.startsWith("NEW ZEALAND")) return { kind: "context", geo: geoForCountry("NZ") };
      if (prev.countryCode === "KR") {
        const hit = KR_REGIONS[hu];
        if (hit) {
          return {
            kind: "context",
            geo: withGeo("KR", { admin1Code: hit.code, stateOrProvince: hit.name }),
          };
        }
      }
      if (prev.countryCode === "MY") {
        const hit = MY_REGIONS[hu];
        if (hit) {
          return {
            kind: "context",
            geo: withGeo("MY", { admin1Code: hit.code, stateOrProvince: hit.name }),
          };
        }
      }
    }
    if (section === "C4") {
      const hit = JP_PREFECTURES[hu];
      if (hit) {
        return {
          kind: "context",
          geo: withGeo("JP", { admin1Code: hit.code, stateOrProvince: hit.name }),
        };
      }
    }
    if (section === "D2") {
      if (hu.startsWith("UNION TERRITORIES")) {
        return { kind: "context", geo: withGeo("IN") };
      }
      const state = inStateGeo(h);
      if (state) return { kind: "context", geo: state };
    }
    if (section === "E2") {
      const district = tnDistrictGeo(h);
      if (district) return { kind: "context", geo: district };
    }
    if (["B2", "B3", "B4"].includes(section)) {
      const code = resolveCountryCode(h);
      if (code) return { kind: "context", geo: geoForCountry(code) };
    }
  }

  // Generic country fallback for exact/em-dash headings
  const fallbackCode = resolveCountryCode(h);
  if (fallbackCode) {
    return { kind: "context", geo: geoForCountry(fallbackCode) };
  }
  return null;
}

export function isSeparatorLine(line: string): boolean {
  const t = line.trim();
  return t.length >= 4 && /^[-=_]+$/.test(t);
}

export function nextNonEmptyLine(lines: string[], start: number): string {
  for (let i = start; i < lines.length; i += 1) {
    const t = (lines[i] ?? "").trim();
    if (t) return t;
  }
  return "";
}

export function prevNonEmptyLine(lines: string[], start: number): string {
  for (let i = start; i >= 0; i -= 1) {
    const t = (lines[i] ?? "").trim();
    if (t) return t;
  }
  return "";
}

const META_LINE_RE =
  /^(Definition|Purpose|Note|Notes|Scope|Location|Locations|Date rule|Date status|Type|Calendar treatment|Source|Sources|Coverage|Version|Important|Warning|Caution|Example|Template)\s*:/i;

export function isHeadingLine(
  lines: string[],
  index: number,
  volume: Volume,
  section: string
): boolean {
  const trimmed = (lines[index] ?? "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("•")) return false;
  if (trimmed.includes("|")) return false;
  if (isSeparatorLine(trimmed)) return false;
  if (/^\[[^\]]+\]$/.test(trimmed)) return false;
  if (/^(SECTION\s+|[A-Z]\d?(?:-[A-Z])?\.\s)/.test(trimmed)) return false;
  if (/^\d+\.\s/.test(trimmed)) return false;
  if (META_LINE_RE.test(trimmed)) return false;
  if (trimmed.length > 120) return false;
  if (/[.]$/.test(trimmed)) return false;
  if (/^[\[(]/.test(trimmed)) return false;

  const next = nextNonEmptyLine(lines, index + 1);
  const prev = prevNonEmptyLine(lines, index - 1);
  const underlined = isSeparatorLine(next) || isSeparatorLine(prev);
  const hasUppercase = /[A-ZÀ-ÖØ-Þ]/.test(trimmed);
  const hasLowercase = /[a-zà-öø-ÿ]/.test(trimmed);
  const allCaps = hasUppercase && !hasLowercase;

  if (allCaps) {
    if (underlined) return true;
    if (
      next &&
      (next.startsWith("•") || /^(Scope|Location|Locations|Date rule)\s*:/i.test(next))
    ) {
      return true;
    }
    return false;
  }

  // V3 J2/J3/J4 title-case headings followed by block labels
  if (volume === "V3" && /^J[1-4]$/.test(section)) {
    if (
      next &&
      /^(Location|Locations|Date rule|Scope)\s*:/i.test(next) &&
      trimmed.length <= 100 &&
      hasUppercase
    ) {
      return true;
    }
  }
  return false;
}

export function sectionBase(section: string): string {
  return section.split("-")[0] ?? section;
}

export function sectionResetGeo(volume: Volume, section: string): GeoContext {
  const base = sectionBase(section);
  if (volume === "V1") {
    if (base.startsWith("D")) return withGeo("IN");
    if (base.startsWith("E")) {
      return withGeo("IN", {
        admin1Code: "TN",
        stateOrProvince: "Tamil Nadu",
      });
    }
    return emptyGeo(null);
  }
  if (volume === "V2") {
    if (base === "C2-A") return geoForCountry("US");
    if (base === "C2-B") return geoForCountry("CA");
    if (base === "C2-C") return geoForCountry("AU");
    if (base === "D2") return withGeo("IN");
    if (base === "E2") {
      return withGeo("IN", {
        admin1Code: "TN",
        stateOrProvince: "Tamil Nadu",
      });
    }
    if (base === "C4") return geoForCountry("JP");
    return emptyGeo(null);
  }
  if (volume === "V4") {
    if (base === "U4") return withGeo("IN");
    return emptyGeo(null);
  }
  // V3
  const baseLetter = base.charAt(0);
  const num = base.slice(1);
  if (baseLetter === "K") {
    if (num === "1") return geoForCountry("US");
    if (num === "2") return geoForCountry("CA");
    if (num === "3") return geoForCountry("MX");
  }
  if (baseLetter === "L") {
    if (num === "1") return geoForCountry("BR");
    if (num === "2") return geoForCountry("AR");
    if (num === "3") return geoForCountry("PE");
    if (num === "4") return geoForCountry("BO");
  }
  if (baseLetter === "M") {
    if (num === "1") return geoForCountry("ES");
    if (num === "2") return geoForCountry("IT");
    if (num === "3") return geoForCountry("FR");
  }
  if (baseLetter === "N") {
    if (num === "1") return geoForCountry("NG");
    if (num === "2") return geoForCountry("GH");
    if (num === "3") return geoForCountry("ZM");
    if (num === "4") return geoForCountry("TZ");
    if (num === "5") return geoForCountry("ZA");
  }
  if (baseLetter === "O") {
    if (num === "1") return geoForCountry("PK");
    if (num === "3") return geoForCountry("ID");
    if (num === "4") return geoForCountry("PH");
    if (num === "5") return geoForCountry("CN");
    if (num === "6") return geoForCountry("JP");
    if (num === "9") return geoForCountry("ET");
  }
  return emptyGeo(null);
}

export function titleCaseHeading(raw: string): string {
  return titleCaseName(raw.replace(/\s+/g, " ").trim());
}

const US_CITY_STATE: Record<string, { code: string; name: string; locality: string }> = {
  "new york city": { code: "NY", name: "New York", locality: "New York City" },
  "new orleans": { code: "LA", name: "Louisiana", locality: "New Orleans" },
  boston: { code: "MA", name: "Massachusetts", locality: "Boston" },
  chicago: { code: "IL", name: "Illinois", locality: "Chicago" },
};

export function resolveV1FPlace(leftRaw: string, base: GeoContext): GeoContext {
  const left = leftRaw.replace(/^across\s+/i, "").trim();
  const lu = left.toUpperCase();

  if (/^Scotland$/i.test(left)) return withGeo("GB", { admin1Code: "SCT", stateOrProvince: "Scotland" });
  if (/^Wales$/i.test(left)) return withGeo("GB", { admin1Code: "WLS", stateOrProvince: "Wales" });
  if (/^Northern Ireland$/i.test(left)) return withGeo("GB", { admin1Code: "NIR", stateOrProvince: "Northern Ireland" });
  if (/^England$/i.test(left)) return withGeo("GB", { admin1Code: "ENG", stateOrProvince: "England" });

  const city = US_CITY_STATE[left.toLowerCase()];
  if (city) {
    return withGeo("US", { admin1Code: city.code, stateOrProvince: city.name, locality: city.locality });
  }
  const usState = US_STATE_MAP[lu];
  if (usState) {
    return withGeo("US", { admin1Code: usState.code, stateOrProvince: usState.name });
  }
  const ca = CA_PROVINCES[lu];
  if (ca) {
    return withGeo("CA", { admin1Code: ca.code, stateOrProvince: ca.name });
  }
  const au = AU_STATES[lu];
  if (au) {
    return withGeo("AU", { admin1Code: au.code, stateOrProvince: au.name });
  }
  const jp = JP_PREFECTURES[lu];
  if (jp) {
    return withGeo("JP", { admin1Code: jp.code, stateOrProvince: jp.name });
  }
  if (/^Toyama\s*\/\s*Gifu$/i.test(left)) {
    return withGeo("JP", { stateOrProvince: "Toyama / Gifu" });
  }
  const code = resolveCountryCode(left);
  if (code) return geoForCountry(code);
  const textCode = resolveCountryFromText(left);
  if (textCode) return geoForCountry(textCode);
  return { ...base, stateOrProvince: base.stateOrProvince ?? left };
}
