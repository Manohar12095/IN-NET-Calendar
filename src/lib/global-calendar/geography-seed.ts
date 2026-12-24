import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Volume4GeographySnapshot } from "@/lib/global-calendar/volume4-geography";
import type { Database } from "@/types/database";

export interface SeedCountry {
  code: string;
  name: string;
  default_timezone: string;
  default_calendar_system: string;
}

// Comprehensive global ISO-2 country directory aligned with V1/V2/V3 encyclopedias
export const SEED_COUNTRIES: SeedCountry[] = [
  { code: "IN", name: "India", default_timezone: "Asia/Kolkata", default_calendar_system: "gregorian" },
  { code: "US", name: "United States", default_timezone: "America/New_York", default_calendar_system: "gregorian" },
  { code: "GB", name: "United Kingdom", default_timezone: "Europe/London", default_calendar_system: "gregorian" },
  { code: "CA", name: "Canada", default_timezone: "America/Toronto", default_calendar_system: "gregorian" },
  { code: "AU", name: "Australia", default_timezone: "Australia/Sydney", default_calendar_system: "gregorian" },
  { code: "NZ", name: "New Zealand", default_timezone: "Pacific/Auckland", default_calendar_system: "gregorian" },
  { code: "SG", name: "Singapore", default_timezone: "Asia/Singapore", default_calendar_system: "gregorian" },
  { code: "MY", name: "Malaysia", default_timezone: "Asia/Kuala_Lumpur", default_calendar_system: "gregorian" },
  { code: "LK", name: "Sri Lanka", default_timezone: "Asia/Colombo", default_calendar_system: "gregorian" },
  { code: "AE", name: "United Arab Emirates", default_timezone: "Asia/Dubai", default_calendar_system: "hijri" },
  { code: "SA", name: "Saudi Arabia", default_timezone: "Asia/Riyadh", default_calendar_system: "hijri" },
  { code: "QA", name: "Qatar", default_timezone: "Asia/Qatar", default_calendar_system: "hijri" },
  { code: "KW", name: "Kuwait", default_timezone: "Asia/Kuwait", default_calendar_system: "hijri" },
  { code: "OM", name: "Oman", default_timezone: "Asia/Muscat", default_calendar_system: "hijri" },
  { code: "BH", name: "Bahrain", default_timezone: "Asia/Bahrain", default_calendar_system: "hijri" },
  { code: "CN", name: "China", default_timezone: "Asia/Shanghai", default_calendar_system: "chinese_lunisolar" },
  { code: "JP", name: "Japan", default_timezone: "Asia/Tokyo", default_calendar_system: "gregorian" },
  { code: "KR", name: "South Korea", default_timezone: "Asia/Seoul", default_calendar_system: "chinese_lunisolar" },
  { code: "TH", name: "Thailand", default_timezone: "Asia/Bangkok", default_calendar_system: "buddhist" },
  { code: "VN", name: "Vietnam", default_timezone: "Asia/Ho_Chi_Minh", default_calendar_system: "chinese_lunisolar" },
  { code: "ID", name: "Indonesia", default_timezone: "Asia/Jakarta", default_calendar_system: "gregorian" },
  { code: "PH", name: "Philippines", default_timezone: "Asia/Manila", default_calendar_system: "gregorian" },
  { code: "NP", name: "Nepal", default_timezone: "Asia/Kathmandu", default_calendar_system: "bikram_sambat" },
  { code: "BD", name: "Bangladesh", default_timezone: "Asia/Dhaka", default_calendar_system: "gregorian" },
  { code: "PK", name: "Pakistan", default_timezone: "Asia/Karachi", default_calendar_system: "hijri" },
  { code: "DE", name: "Germany", default_timezone: "Europe/Berlin", default_calendar_system: "gregorian" },
  { code: "FR", name: "France", default_timezone: "Europe/Paris", default_calendar_system: "gregorian" },
  { code: "IT", name: "Italy", default_timezone: "Europe/Rome", default_calendar_system: "gregorian" },
  { code: "ES", name: "Spain", default_timezone: "Europe/Madrid", default_calendar_system: "gregorian" },
  { code: "PT", name: "Portugal", default_timezone: "Europe/Lisbon", default_calendar_system: "gregorian" },
  { code: "NL", name: "Netherlands", default_timezone: "Europe/Amsterdam", default_calendar_system: "gregorian" },
  { code: "BE", name: "Belgium", default_timezone: "Europe/Brussels", default_calendar_system: "gregorian" },
  { code: "CH", name: "Switzerland", default_timezone: "Europe/Zurich", default_calendar_system: "gregorian" },
  { code: "AT", name: "Austria", default_timezone: "Europe/Vienna", default_calendar_system: "gregorian" },
  { code: "SE", name: "Sweden", default_timezone: "Europe/Stockholm", default_calendar_system: "gregorian" },
  { code: "NO", name: "Norway", default_timezone: "Europe/Oslo", default_calendar_system: "gregorian" },
  { code: "DK", name: "Denmark", default_timezone: "Europe/Copenhagen", default_calendar_system: "gregorian" },
  { code: "FI", name: "Finland", default_timezone: "Europe/Helsinki", default_calendar_system: "gregorian" },
  { code: "IE", name: "Ireland", default_timezone: "Europe/Dublin", default_calendar_system: "gregorian" },
  { code: "PL", name: "Poland", default_timezone: "Europe/Warsaw", default_calendar_system: "gregorian" },
  { code: "CZ", name: "Czechia", default_timezone: "Europe/Prague", default_calendar_system: "gregorian" },
  { code: "GR", name: "Greece", default_timezone: "Europe/Athens", default_calendar_system: "gregorian" },
  { code: "TR", name: "Turkey", default_timezone: "Europe/Istanbul", default_calendar_system: "gregorian" },
  { code: "RU", name: "Russia", default_timezone: "Europe/Moscow", default_calendar_system: "gregorian" },
  { code: "UA", name: "Ukraine", default_timezone: "Europe/Kyiv", default_calendar_system: "gregorian" },
  { code: "IL", name: "Israel", default_timezone: "Asia/Jerusalem", default_calendar_system: "hebrew" },
  { code: "IR", name: "Iran", default_timezone: "Asia/Tehran", default_calendar_system: "zoroastrian" },
  { code: "EG", name: "Egypt", default_timezone: "Africa/Cairo", default_calendar_system: "gregorian" },
  { code: "NG", name: "Nigeria", default_timezone: "Africa/Lagos", default_calendar_system: "gregorian" },
  { code: "KE", name: "Kenya", default_timezone: "Africa/Nairobi", default_calendar_system: "gregorian" },
  { code: "ZA", name: "South Africa", default_timezone: "Africa/Johannesburg", default_calendar_system: "gregorian" },
  { code: "ET", name: "Ethiopia", default_timezone: "Africa/Addis_Ababa", default_calendar_system: "ethiopian" },
  { code: "MA", name: "Morocco", default_timezone: "Africa/Casablanca", default_calendar_system: "hijri" },
  { code: "BR", name: "Brazil", default_timezone: "America/Sao_Paulo", default_calendar_system: "gregorian" },
  { code: "MX", name: "Mexico", default_timezone: "America/Mexico_City", default_calendar_system: "gregorian" },
  { code: "AR", name: "Argentina", default_timezone: "America/Argentina/Buenos_Aires", default_calendar_system: "gregorian" },
  { code: "CL", name: "Chile", default_timezone: "America/Santiago", default_calendar_system: "gregorian" },
  { code: "CO", name: "Colombia", default_timezone: "America/Bogota", default_calendar_system: "gregorian" },
  { code: "PE", name: "Peru", default_timezone: "America/Lima", default_calendar_system: "gregorian" },
  { code: "BO", name: "Bolivia", default_timezone: "America/La_Paz", default_calendar_system: "gregorian" },
  { code: "CU", name: "Cuba", default_timezone: "America/Havana", default_calendar_system: "gregorian" },
  { code: "AL", name: "Albania", default_timezone: "Europe/Tirane", default_calendar_system: "gregorian" },
  { code: "BA", name: "Bosnia and Herzegovina", default_timezone: "Europe/Sarajevo", default_calendar_system: "gregorian" },
  { code: "HR", name: "Croatia", default_timezone: "Europe/Zagreb", default_calendar_system: "gregorian" },
  { code: "CY", name: "Cyprus", default_timezone: "Asia/Nicosia", default_calendar_system: "gregorian" },
  { code: "LA", name: "Laos", default_timezone: "Asia/Vientiane", default_calendar_system: "buddhist" },
  { code: "KH", name: "Cambodia", default_timezone: "Asia/Phnom_Penh", default_calendar_system: "buddhist" },
  { code: "MM", name: "Myanmar", default_timezone: "Asia/Yangon", default_calendar_system: "buddhist" },
  { code: "MN", name: "Mongolia", default_timezone: "Asia/Ulaanbaatar", default_calendar_system: "gregorian" },
  { code: "TZ", name: "Tanzania", default_timezone: "Africa/Dar_es_Salaam", default_calendar_system: "gregorian" },
  { code: "GH", name: "Ghana", default_timezone: "Africa/Accra", default_calendar_system: "gregorian" },
  { code: "SN", name: "Senegal", default_timezone: "Africa/Dakar", default_calendar_system: "hijri" },
  { code: "IS", name: "Iceland", default_timezone: "Atlantic/Reykjavik", default_calendar_system: "gregorian" },
  { code: "LU", name: "Luxembourg", default_timezone: "Europe/Luxembourg", default_calendar_system: "gregorian" },
  { code: "BT", name: "Bhutan", default_timezone: "Asia/Thimphu", default_calendar_system: "buddhist" },
  { code: "EU", name: "European Union", default_timezone: "Europe/Brussels", default_calendar_system: "gregorian" },
  // Additional ISO 3166-1 countries/territories referenced by V2/V3 encyclopedia sections.
  { code: "AF", name: "Afghanistan", default_timezone: "Asia/Kabul", default_calendar_system: "hijri" },
  { code: "DZ", name: "Algeria", default_timezone: "Africa/Algiers", default_calendar_system: "gregorian" },
  { code: "AD", name: "Andorra", default_timezone: "Europe/Andorra", default_calendar_system: "gregorian" },
  { code: "AO", name: "Angola", default_timezone: "Africa/Luanda", default_calendar_system: "gregorian" },
  { code: "AG", name: "Antigua and Barbuda", default_timezone: "America/Antigua", default_calendar_system: "gregorian" },
  { code: "AM", name: "Armenia", default_timezone: "Asia/Yerevan", default_calendar_system: "gregorian" },
  { code: "AZ", name: "Azerbaijan", default_timezone: "Asia/Baku", default_calendar_system: "gregorian" },
  { code: "BS", name: "Bahamas", default_timezone: "America/Nassau", default_calendar_system: "gregorian" },
  { code: "BB", name: "Barbados", default_timezone: "America/Barbados", default_calendar_system: "gregorian" },
  { code: "BY", name: "Belarus", default_timezone: "Europe/Minsk", default_calendar_system: "gregorian" },
  { code: "BZ", name: "Belize", default_timezone: "America/Belize", default_calendar_system: "gregorian" },
  { code: "BJ", name: "Benin", default_timezone: "Africa/Porto-Novo", default_calendar_system: "gregorian" },
  { code: "BW", name: "Botswana", default_timezone: "Africa/Gaborone", default_calendar_system: "gregorian" },
  { code: "BN", name: "Brunei", default_timezone: "Asia/Brunei", default_calendar_system: "gregorian" },
  { code: "BG", name: "Bulgaria", default_timezone: "Europe/Sofia", default_calendar_system: "gregorian" },
  { code: "BF", name: "Burkina Faso", default_timezone: "Africa/Ouagadougou", default_calendar_system: "gregorian" },
  { code: "BI", name: "Burundi", default_timezone: "Africa/Bujumbura", default_calendar_system: "gregorian" },
  { code: "CV", name: "Cabo Verde", default_timezone: "Atlantic/Cape_Verde", default_calendar_system: "gregorian" },
  { code: "CM", name: "Cameroon", default_timezone: "Africa/Douala", default_calendar_system: "gregorian" },
  { code: "CF", name: "Central African Republic", default_timezone: "Africa/Bangui", default_calendar_system: "gregorian" },
  { code: "TD", name: "Chad", default_timezone: "Africa/Ndjamena", default_calendar_system: "gregorian" },
  { code: "KM", name: "Comoros", default_timezone: "Indian/Comoro", default_calendar_system: "gregorian" },
  { code: "CG", name: "Congo", default_timezone: "Africa/Brazzaville", default_calendar_system: "gregorian" },
  { code: "CD", name: "Democratic Republic of the Congo", default_timezone: "Africa/Kinshasa", default_calendar_system: "gregorian" },
  { code: "CR", name: "Costa Rica", default_timezone: "America/Costa_Rica", default_calendar_system: "gregorian" },
  { code: "CI", name: "Côte d'Ivoire", default_timezone: "Africa/Abidjan", default_calendar_system: "gregorian" },
  { code: "DJ", name: "Djibouti", default_timezone: "Africa/Djibouti", default_calendar_system: "hijri" },
  { code: "DM", name: "Dominica", default_timezone: "America/Dominica", default_calendar_system: "gregorian" },
  { code: "DO", name: "Dominican Republic", default_timezone: "America/Santo_Domingo", default_calendar_system: "gregorian" },
  { code: "EC", name: "Ecuador", default_timezone: "America/Guayaquil", default_calendar_system: "gregorian" },
  { code: "SV", name: "El Salvador", default_timezone: "America/El_Salvador", default_calendar_system: "gregorian" },
  { code: "GQ", name: "Equatorial Guinea", default_timezone: "Africa/Malabo", default_calendar_system: "gregorian" },
  { code: "ER", name: "Eritrea", default_timezone: "Africa/Asmara", default_calendar_system: "gregorian" },
  { code: "EE", name: "Estonia", default_timezone: "Europe/Tallinn", default_calendar_system: "gregorian" },
  { code: "SZ", name: "Eswatini", default_timezone: "Africa/Mbabane", default_calendar_system: "gregorian" },
  { code: "FJ", name: "Fiji", default_timezone: "Pacific/Fiji", default_calendar_system: "gregorian" },
  { code: "GA", name: "Gabon", default_timezone: "Africa/Libreville", default_calendar_system: "gregorian" },
  { code: "GM", name: "Gambia", default_timezone: "Africa/Banjul", default_calendar_system: "gregorian" },
  { code: "GE", name: "Georgia", default_timezone: "Asia/Tbilisi", default_calendar_system: "gregorian" },
  { code: "GI", name: "Gibraltar", default_timezone: "Europe/Gibraltar", default_calendar_system: "gregorian" },
  { code: "GL", name: "Greenland", default_timezone: "America/Nuuk", default_calendar_system: "gregorian" },
  { code: "GD", name: "Grenada", default_timezone: "America/Grenada", default_calendar_system: "gregorian" },
  { code: "GT", name: "Guatemala", default_timezone: "America/Guatemala", default_calendar_system: "gregorian" },
  { code: "GN", name: "Guinea", default_timezone: "Africa/Conakry", default_calendar_system: "gregorian" },
  { code: "GW", name: "Guinea-Bissau", default_timezone: "Africa/Bissau", default_calendar_system: "gregorian" },
  { code: "GY", name: "Guyana", default_timezone: "America/Guyana", default_calendar_system: "gregorian" },
  { code: "HT", name: "Haiti", default_timezone: "America/Port-au-Prince", default_calendar_system: "gregorian" },
  { code: "HN", name: "Honduras", default_timezone: "America/Tegucigalpa", default_calendar_system: "gregorian" },
  { code: "HK", name: "Hong Kong", default_timezone: "Asia/Hong_Kong", default_calendar_system: "chinese_lunisolar" },
  { code: "HU", name: "Hungary", default_timezone: "Europe/Budapest", default_calendar_system: "gregorian" },
  { code: "IQ", name: "Iraq", default_timezone: "Asia/Baghdad", default_calendar_system: "hijri" },
  { code: "JM", name: "Jamaica", default_timezone: "America/Jamaica", default_calendar_system: "gregorian" },
  { code: "JO", name: "Jordan", default_timezone: "Asia/Amman", default_calendar_system: "hijri" },
  { code: "KZ", name: "Kazakhstan", default_timezone: "Asia/Almaty", default_calendar_system: "gregorian" },
  { code: "KI", name: "Kiribati", default_timezone: "Pacific/Tarawa", default_calendar_system: "gregorian" },
  { code: "KP", name: "North Korea", default_timezone: "Asia/Pyongyang", default_calendar_system: "gregorian" },
  { code: "KG", name: "Kyrgyzstan", default_timezone: "Asia/Bishkek", default_calendar_system: "gregorian" },
  { code: "LV", name: "Latvia", default_timezone: "Europe/Riga", default_calendar_system: "gregorian" },
  { code: "LB", name: "Lebanon", default_timezone: "Asia/Beirut", default_calendar_system: "gregorian" },
  { code: "LS", name: "Lesotho", default_timezone: "Africa/Maseru", default_calendar_system: "gregorian" },
  { code: "LR", name: "Liberia", default_timezone: "Africa/Monrovia", default_calendar_system: "gregorian" },
  { code: "LY", name: "Libya", default_timezone: "Africa/Tripoli", default_calendar_system: "hijri" },
  { code: "LI", name: "Liechtenstein", default_timezone: "Europe/Vaduz", default_calendar_system: "gregorian" },
  { code: "LT", name: "Lithuania", default_timezone: "Europe/Vilnius", default_calendar_system: "gregorian" },
  { code: "MO", name: "Macao", default_timezone: "Asia/Macau", default_calendar_system: "chinese_lunisolar" },
  { code: "MG", name: "Madagascar", default_timezone: "Indian/Antananarivo", default_calendar_system: "gregorian" },
  { code: "MW", name: "Malawi", default_timezone: "Africa/Blantyre", default_calendar_system: "gregorian" },
  { code: "MV", name: "Maldives", default_timezone: "Indian/Maldives", default_calendar_system: "hijri" },
  { code: "ML", name: "Mali", default_timezone: "Africa/Bamako", default_calendar_system: "gregorian" },
  { code: "MT", name: "Malta", default_timezone: "Europe/Malta", default_calendar_system: "gregorian" },
  { code: "MH", name: "Marshall Islands", default_timezone: "Pacific/Majuro", default_calendar_system: "gregorian" },
  { code: "MR", name: "Mauritania", default_timezone: "Africa/Nouakchott", default_calendar_system: "hijri" },
  { code: "MU", name: "Mauritius", default_timezone: "Indian/Mauritius", default_calendar_system: "gregorian" },
  { code: "FM", name: "Micronesia", default_timezone: "Pacific/Chuuk", default_calendar_system: "gregorian" },
  { code: "MD", name: "Moldova", default_timezone: "Europe/Chisinau", default_calendar_system: "gregorian" },
  { code: "MC", name: "Monaco", default_timezone: "Europe/Monaco", default_calendar_system: "gregorian" },
  { code: "ME", name: "Montenegro", default_timezone: "Europe/Podgorica", default_calendar_system: "gregorian" },
  { code: "MZ", name: "Mozambique", default_timezone: "Africa/Maputo", default_calendar_system: "gregorian" },
  { code: "NA", name: "Namibia", default_timezone: "Africa/Windhoek", default_calendar_system: "gregorian" },
  { code: "NR", name: "Nauru", default_timezone: "Pacific/Nauru", default_calendar_system: "gregorian" },
  { code: "NI", name: "Nicaragua", default_timezone: "America/Managua", default_calendar_system: "gregorian" },
  { code: "NE", name: "Niger", default_timezone: "Africa/Niamey", default_calendar_system: "gregorian" },
  { code: "NU", name: "Niue", default_timezone: "Pacific/Niue", default_calendar_system: "gregorian" },
  { code: "MK", name: "North Macedonia", default_timezone: "Europe/Skopje", default_calendar_system: "gregorian" },
  { code: "PW", name: "Palau", default_timezone: "Pacific/Palau", default_calendar_system: "gregorian" },
  { code: "PS", name: "Palestine", default_timezone: "Asia/Gaza", default_calendar_system: "gregorian" },
  { code: "PA", name: "Panama", default_timezone: "America/Panama", default_calendar_system: "gregorian" },
  { code: "PG", name: "Papua New Guinea", default_timezone: "Pacific/Port_Moresby", default_calendar_system: "gregorian" },
  { code: "PY", name: "Paraguay", default_timezone: "America/Asuncion", default_calendar_system: "gregorian" },
  { code: "PR", name: "Puerto Rico", default_timezone: "America/Puerto_Rico", default_calendar_system: "gregorian" },
  { code: "RO", name: "Romania", default_timezone: "Europe/Bucharest", default_calendar_system: "gregorian" },
  { code: "RW", name: "Rwanda", default_timezone: "Africa/Kigali", default_calendar_system: "gregorian" },
  { code: "KN", name: "Saint Kitts and Nevis", default_timezone: "America/St_Kitts", default_calendar_system: "gregorian" },
  { code: "LC", name: "Saint Lucia", default_timezone: "America/St_Lucia", default_calendar_system: "gregorian" },
  { code: "VC", name: "Saint Vincent and the Grenadines", default_timezone: "America/St_Vincent", default_calendar_system: "gregorian" },
  { code: "WS", name: "Samoa", default_timezone: "Pacific/Apia", default_calendar_system: "gregorian" },
  { code: "SM", name: "San Marino", default_timezone: "Europe/San_Marino", default_calendar_system: "gregorian" },
  { code: "ST", name: "Sao Tome and Principe", default_timezone: "Africa/Sao_Tome", default_calendar_system: "gregorian" },
  { code: "RS", name: "Serbia", default_timezone: "Europe/Belgrade", default_calendar_system: "gregorian" },
  { code: "SC", name: "Seychelles", default_timezone: "Indian/Mahe", default_calendar_system: "gregorian" },
  { code: "SL", name: "Sierra Leone", default_timezone: "Africa/Freetown", default_calendar_system: "gregorian" },
  { code: "SK", name: "Slovakia", default_timezone: "Europe/Bratislava", default_calendar_system: "gregorian" },
  { code: "SI", name: "Slovenia", default_timezone: "Europe/Ljubljana", default_calendar_system: "gregorian" },
  { code: "SB", name: "Solomon Islands", default_timezone: "Pacific/Guadalcanal", default_calendar_system: "gregorian" },
  { code: "SO", name: "Somalia", default_timezone: "Africa/Mogadishu", default_calendar_system: "hijri" },
  { code: "SS", name: "South Sudan", default_timezone: "Africa/Juba", default_calendar_system: "gregorian" },
  { code: "SD", name: "Sudan", default_timezone: "Africa/Khartoum", default_calendar_system: "hijri" },
  { code: "SR", name: "Suriname", default_timezone: "America/Paramaribo", default_calendar_system: "gregorian" },
  { code: "SY", name: "Syria", default_timezone: "Asia/Damascus", default_calendar_system: "gregorian" },
  { code: "TW", name: "Taiwan", default_timezone: "Asia/Taipei", default_calendar_system: "chinese_lunisolar" },
  { code: "TJ", name: "Tajikistan", default_timezone: "Asia/Dushanbe", default_calendar_system: "gregorian" },
  { code: "TL", name: "Timor-Leste", default_timezone: "Asia/Dili", default_calendar_system: "gregorian" },
  { code: "TG", name: "Togo", default_timezone: "Africa/Lome", default_calendar_system: "gregorian" },
  { code: "TO", name: "Tonga", default_timezone: "Pacific/Tongatapu", default_calendar_system: "gregorian" },
  { code: "TT", name: "Trinidad and Tobago", default_timezone: "America/Port_of_Spain", default_calendar_system: "gregorian" },
  { code: "TN", name: "Tunisia", default_timezone: "Africa/Tunis", default_calendar_system: "gregorian" },
  { code: "TM", name: "Turkmenistan", default_timezone: "Asia/Ashgabat", default_calendar_system: "gregorian" },
  { code: "TV", name: "Tuvalu", default_timezone: "Pacific/Funafuti", default_calendar_system: "gregorian" },
  { code: "UG", name: "Uganda", default_timezone: "Africa/Kampala", default_calendar_system: "gregorian" },
  { code: "UY", name: "Uruguay", default_timezone: "America/Montevideo", default_calendar_system: "gregorian" },
  { code: "UZ", name: "Uzbekistan", default_timezone: "Asia/Tashkent", default_calendar_system: "gregorian" },
  { code: "VU", name: "Vanuatu", default_timezone: "Pacific/Efate", default_calendar_system: "gregorian" },
  { code: "VA", name: "Vatican City", default_timezone: "Europe/Vatican", default_calendar_system: "gregorian" },
  { code: "VE", name: "Venezuela", default_timezone: "America/Caracas", default_calendar_system: "gregorian" },
  { code: "EH", name: "Western Sahara", default_timezone: "Africa/El_Aaiun", default_calendar_system: "gregorian" },
  { code: "YE", name: "Yemen", default_timezone: "Asia/Aden", default_calendar_system: "hijri" },
  { code: "ZM", name: "Zambia", default_timezone: "Africa/Lusaka", default_calendar_system: "gregorian" },
  { code: "ZW", name: "Zimbabwe", default_timezone: "Africa/Harare", default_calendar_system: "gregorian" },
  { code: "FO", name: "Faroe Islands", default_timezone: "Atlantic/Faroe", default_calendar_system: "gregorian" },
  { code: "CW", name: "Curaçao", default_timezone: "America/Curacao", default_calendar_system: "gregorian" },
  { code: "AX", name: "Åland Islands", default_timezone: "Europe/Mariehamn", default_calendar_system: "gregorian" },
  { code: "XK", name: "Kosovo", default_timezone: "Europe/Belgrade", default_calendar_system: "gregorian" },
  { code: "CK", name: "Cook Islands", default_timezone: "Pacific/Rarotonga", default_calendar_system: "gregorian" },
  // Remaining ISO 3166-1 territories and areas from Volume IV Section W (249 ISO total)
  { code: "AI", name: "Anguilla", default_timezone: "America/Anguilla", default_calendar_system: "gregorian" },
  { code: "AQ", name: "Antarctica", default_timezone: "Antarctica/McMurdo", default_calendar_system: "gregorian" },
  { code: "AW", name: "Aruba", default_timezone: "America/Aruba", default_calendar_system: "gregorian" },
  { code: "BM", name: "Bermuda", default_timezone: "Atlantic/Bermuda", default_calendar_system: "gregorian" },
  { code: "BQ", name: "Bonaire, Sint Eustatius and Saba", default_timezone: "America/Kralendijk", default_calendar_system: "gregorian" },
  { code: "BV", name: "Bouvet Island", default_timezone: "Europe/Oslo", default_calendar_system: "gregorian" },
  { code: "IO", name: "British Indian Ocean Territory", default_timezone: "Indian/Chagos", default_calendar_system: "gregorian" },
  { code: "CX", name: "Christmas Island", default_timezone: "Indian/Christmas", default_calendar_system: "gregorian" },
  { code: "CC", name: "Cocos (Keeling) Islands", default_timezone: "Indian/Cocos", default_calendar_system: "gregorian" },
  { code: "FK", name: "Falkland Islands (Malvinas)", default_timezone: "Atlantic/Stanley", default_calendar_system: "gregorian" },
  { code: "GF", name: "French Guiana", default_timezone: "America/Cayenne", default_calendar_system: "gregorian" },
  { code: "PF", name: "French Polynesia", default_timezone: "Pacific/Tahiti", default_calendar_system: "gregorian" },
  { code: "TF", name: "French Southern Territories", default_timezone: "Indian/Kerguelen", default_calendar_system: "gregorian" },
  { code: "GP", name: "Guadeloupe", default_timezone: "America/Guadeloupe", default_calendar_system: "gregorian" },
  { code: "GU", name: "Guam", default_timezone: "Pacific/Guam", default_calendar_system: "gregorian" },
  { code: "GG", name: "Guernsey", default_timezone: "Europe/Guernsey", default_calendar_system: "gregorian" },
  { code: "HM", name: "Heard Island and McDonald Islands", default_timezone: "Indian/Kerguelen", default_calendar_system: "gregorian" },
  { code: "IM", name: "Isle of Man", default_timezone: "Europe/Isle_of_Man", default_calendar_system: "gregorian" },
  { code: "JE", name: "Jersey", default_timezone: "Europe/Jersey", default_calendar_system: "gregorian" },
  { code: "MQ", name: "Martinique", default_timezone: "America/Martinique", default_calendar_system: "gregorian" },
  { code: "YT", name: "Mayotte", default_timezone: "Indian/Mayotte", default_calendar_system: "gregorian" },
  { code: "NF", name: "Norfolk Island", default_timezone: "Pacific/Norfolk", default_calendar_system: "gregorian" },
  { code: "PN", name: "Pitcairn", default_timezone: "Pacific/Pitcairn", default_calendar_system: "gregorian" },
  { code: "RE", name: "Réunion", default_timezone: "Indian/Reunion", default_calendar_system: "gregorian" },
  { code: "BL", name: "Saint Barthélemy", default_timezone: "America/St_Barthelemy", default_calendar_system: "gregorian" },
  { code: "SH", name: "Saint Helena, Ascension and Tristan da Cunha", default_timezone: "Atlantic/St_Helena", default_calendar_system: "gregorian" },
  { code: "MF", name: "Saint Martin (French part)", default_timezone: "America/Marigot", default_calendar_system: "gregorian" },
  { code: "PM", name: "Saint Pierre and Miquelon", default_timezone: "America/Miquelon", default_calendar_system: "gregorian" },
  { code: "SX", name: "Sint Maarten (Dutch part)", default_timezone: "America/Lower_Princes", default_calendar_system: "gregorian" },
  { code: "GS", name: "South Georgia and the South Sandwich Islands", default_timezone: "Atlantic/South_Georgia", default_calendar_system: "gregorian" },
  { code: "SJ", name: "Svalbard and Jan Mayen", default_timezone: "Arctic/Longyearbyen", default_calendar_system: "gregorian" },
  { code: "TK", name: "Tokelau", default_timezone: "Pacific/Fakaofo", default_calendar_system: "gregorian" },
  { code: "TC", name: "Turks and Caicos Islands", default_timezone: "America/Grand_Turk", default_calendar_system: "gregorian" },
  { code: "UM", name: "United States Minor Outlying Islands", default_timezone: "Pacific/Midway", default_calendar_system: "gregorian" },
  { code: "VG", name: "Virgin Islands, British", default_timezone: "America/Tortola", default_calendar_system: "gregorian" },
  { code: "VI", name: "Virgin Islands, U.S.", default_timezone: "America/St_Thomas", default_calendar_system: "gregorian" },
  { code: "WF", name: "Wallis and Futuna", default_timezone: "Pacific/Wallis", default_calendar_system: "gregorian" },
  { code: "AS", name: "American Samoa", default_timezone: "Pacific/Pago_Pago", default_calendar_system: "gregorian" },
  { code: "KY", name: "Cayman Islands", default_timezone: "America/Cayman", default_calendar_system: "gregorian" },
  { code: "MS", name: "Montserrat", default_timezone: "America/Montserrat", default_calendar_system: "gregorian" },
  { code: "NC", name: "New Caledonia", default_timezone: "Pacific/Noumea", default_calendar_system: "gregorian" },
  { code: "MP", name: "Northern Mariana Islands", default_timezone: "Pacific/Saipan", default_calendar_system: "gregorian" },
];

export const INDIA_STATES_AND_UTS: Array<{ code: string; name: string; type: string }> = [
  { code: "AN", name: "Andaman and Nicobar Islands", type: "union_territory" },
  { code: "AP", name: "Andhra Pradesh", type: "state" },
  { code: "AR", name: "Arunachal Pradesh", type: "state" },
  { code: "AS", name: "Assam", type: "state" },
  { code: "BR", name: "Bihar", type: "state" },
  { code: "CH", name: "Chandigarh", type: "union_territory" },
  { code: "CT", name: "Chhattisgarh", type: "state" },
  { code: "DN", name: "Dadra and Nagar Haveli and Daman and Diu", type: "union_territory" },
  { code: "DL", name: "Delhi", type: "union_territory" },
  { code: "GA", name: "Goa", type: "state" },
  { code: "GJ", name: "Gujarat", type: "state" },
  { code: "HR", name: "Haryana", type: "state" },
  { code: "HP", name: "Himachal Pradesh", type: "state" },
  { code: "JK", name: "Jammu and Kashmir", type: "union_territory" },
  { code: "JH", name: "Jharkhand", type: "state" },
  { code: "KA", name: "Karnataka", type: "state" },
  { code: "KL", name: "Kerala", type: "state" },
  { code: "LA", name: "Ladakh", type: "union_territory" },
  { code: "LD", name: "Lakshadweep", type: "union_territory" },
  { code: "MP", name: "Madhya Pradesh", type: "state" },
  { code: "MH", name: "Maharashtra", type: "state" },
  { code: "MN", name: "Manipur", type: "state" },
  { code: "ML", name: "Meghalaya", type: "state" },
  { code: "MZ", name: "Mizoram", type: "state" },
  { code: "NL", name: "Nagaland", type: "state" },
  { code: "OR", name: "Odisha", type: "state" },
  { code: "PY", name: "Puducherry", type: "union_territory" },
  { code: "PB", name: "Punjab", type: "state" },
  { code: "RJ", name: "Rajasthan", type: "state" },
  { code: "SK", name: "Sikkim", type: "state" },
  { code: "TN", name: "Tamil Nadu", type: "state" },
  { code: "TG", name: "Telangana", type: "state" },
  { code: "TR", name: "Tripura", type: "state" },
  { code: "UP", name: "Uttar Pradesh", type: "state" },
  { code: "UT", name: "Uttarakhand", type: "state" },
  { code: "WB", name: "West Bengal", type: "state" },
];

// All 38 official revenue districts of Tamil Nadu (2019 reorganizations included)
export const TAMIL_NADU_DISTRICTS: Array<{ code: string; name: string }> = [
  { code: "ARI", name: "Ariyalur" },
  { code: "CGL", name: "Chengalpattu" },
  { code: "CHN", name: "Chennai" },
  { code: "CBE", name: "Coimbatore" },
  { code: "CUD", name: "Cuddalore" },
  { code: "DPI", name: "Dharmapuri" },
  { code: "DGL", name: "Dindigul" },
  { code: "ERD", name: "Erode" },
  { code: "KKL", name: "Kallakurichi" },
  { code: "KPM", name: "Kanchipuram" },
  { code: "KKM", name: "Kanyakumari" },
  { code: "KAR", name: "Karur" },
  { code: "KRI", name: "Krishnagiri" },
  { code: "MDU", name: "Madurai" },
  { code: "MYD", name: "Mayiladuthurai" },
  { code: "NGP", name: "Nagapattinam" },
  { code: "NMK", name: "Namakkal" },
  { code: "NLG", name: "Nilgiris" },
  { code: "PBL", name: "Perambalur" },
  { code: "PDK", name: "Pudukkottai" },
  { code: "RMD", name: "Ramanathapuram" },
  { code: "RNP", name: "Ranipet" },
  { code: "SLM", name: "Salem" },
  { code: "SVG", name: "Sivaganga" },
  { code: "TSI", name: "Tenkasi" },
  { code: "TNJ", name: "Thanjavur" },
  { code: "THN", name: "Theni" },
  { code: "TTK", name: "Thoothukudi" },
  { code: "TRY", name: "Tiruchirappalli" },
  { code: "TNV", name: "Tirunelveli" },
  { code: "TPT", name: "Tirupattur" },
  { code: "TPR", name: "Tiruppur" },
  { code: "TLR", name: "Tiruvallur" },
  { code: "TVM", name: "Tiruvannamalai" },
  { code: "TVR", name: "Tiruvarur" },
  { code: "VLR", name: "Vellore" },
  { code: "VPM", name: "Villupuram" },
  { code: "VNR", name: "Virudhunagar" },
];

export const US_MAJOR_STATES = [
  { code: "AL", name: "Alabama" },
  { code: "AK", name: "Alaska" },
  { code: "AZ", name: "Arizona" },
  { code: "AR", name: "Arkansas" },
  { code: "CA", name: "California" },
  { code: "CO", name: "Colorado" },
  { code: "CT", name: "Connecticut" },
  { code: "DE", name: "Delaware" },
  { code: "DC", name: "District of Columbia" },
  { code: "FL", name: "Florida" },
  { code: "GA", name: "Georgia" },
  { code: "HI", name: "Hawaii" },
  { code: "ID", name: "Idaho" },
  { code: "IL", name: "Illinois" },
  { code: "IN", name: "Indiana" },
  { code: "IA", name: "Iowa" },
  { code: "KS", name: "Kansas" },
  { code: "KY", name: "Kentucky" },
  { code: "LA", name: "Louisiana" },
  { code: "ME", name: "Maine" },
  { code: "MD", name: "Maryland" },
  { code: "MA", name: "Massachusetts" },
  { code: "MI", name: "Michigan" },
  { code: "MN", name: "Minnesota" },
  { code: "MS", name: "Mississippi" },
  { code: "MO", name: "Missouri" },
  { code: "MT", name: "Montana" },
  { code: "NE", name: "Nebraska" },
  { code: "NV", name: "Nevada" },
  { code: "NH", name: "New Hampshire" },
  { code: "NJ", name: "New Jersey" },
  { code: "NM", name: "New Mexico" },
  { code: "NY", name: "New York" },
  { code: "NC", name: "North Carolina" },
  { code: "ND", name: "North Dakota" },
  { code: "OH", name: "Ohio" },
  { code: "OK", name: "Oklahoma" },
  { code: "OR", name: "Oregon" },
  { code: "PA", name: "Pennsylvania" },
  { code: "RI", name: "Rhode Island" },
  { code: "SC", name: "South Carolina" },
  { code: "SD", name: "South Dakota" },
  { code: "TN", name: "Tennessee" },
  { code: "TX", name: "Texas" },
  { code: "UT", name: "Utah" },
  { code: "VT", name: "Vermont" },
  { code: "VA", name: "Virginia" },
  { code: "WA", name: "Washington" },
  { code: "WV", name: "West Virginia" },
  { code: "WI", name: "Wisconsin" },
  { code: "WY", name: "Wyoming" },
];

export const COUNTRY_NAME_TO_CODE: Record<string, string> = Object.fromEntries(
  SEED_COUNTRIES.flatMap((c) => [
    [c.name.toLowerCase(), c.code],
    [normalizeCountryLookup(c.name), c.code],
  ])
);

const COUNTRY_ALIASES: Record<string, string> = {
  usa: "US",
  "united states of america": "US",
  "united states (usa)": "US",
  uk: "GB",
  "great britain": "GB",
  britain: "GB",
  uae: "AE",
  "south korea": "KR",
  "republic of korea": "KR",
  "north korea / dpr korea": "KP",
  "dpr korea": "KP",
  "democratic people's republic of korea": "KP",
  "the gambia": "GM",
  gambia: "GM",
  "czech republic": "CZ",
  "cote d'ivoire": "CI",
  "ivory coast": "CI",
  "timor-leste": "TL",
  "east timor": "TL",
  "federated states of micronesia": "FM",
  "micronesia (federated states of)": "FM",
  "türkiye": "TR",
  turkiye: "TR",
  "republic of turkiye": "TR",
  "taiwan — additional country / jurisdiction calendar": "TW",
  "chinese taipei": "TW",
  "palestinian territories": "PS",
  "palestinian territories — local and religious calendar leads": "PS",
  palestine: "PS",
  "state of palestine": "PS",
  "congo (republic of the congo)": "CG",
  "republic of the congo": "CG",
  "congo-brazzaville": "CG",
  "democratic republic of the congo": "CD",
  "dr congo": "CD",
  "congo (kinshasa)": "CD",
  "cape verde": "CV",
  "sao tome and principe": "ST",
  "vatican city / holy see": "VA",
  "vatican city": "VA",
  "holy see": "VA",
  "brunei darussalam": "BN",
  "lao pdr": "LA",
  "russian federation": "RU",
  "viet nam": "VN",
  "republic of moldova": "MD",
  "united republic of tanzania": "TZ",
  "plurinational state of bolivia": "BO",
  "bolivarian republic of venezuela": "VE",
  "islamic republic of iran": "IR",
  macedonia: "MK",
  swaziland: "SZ",
  "the netherlands": "NL",
  "the bahamas": "BS",
  "turks and caicos": "TC",
  "cape verde islands": "CV",
  "bolivia, plurinational state of": "BO",
  "congo, the democratic republic of the": "CD",
  "iran, islamic republic of": "IR",
  "korea, democratic people's republic of": "KP",
  "korea, republic of": "KR",
  "lao people's democratic republic": "LA",
  "micronesia, federated states of": "FM",
  "moldova, republic of": "MD",
  "netherlands, kingdom of the": "NL",
  "palestine, state of": "PS",
  "syrian arab republic": "SY",
  "taiwan, province of china": "TW",
  "tanzania, united republic of": "TZ",
  "venezuela, bolivarian republic of": "VE",
  "holy see (vatican city state)": "VA",
  "falkland islands": "FK",
  reunion: "RE",
  "saint barthelemy": "BL",
  "st helena": "SH",
  "saint martin": "MF",
  "sint maarten": "SX",
};

const NORMALIZED_COUNTRY_ALIASES: Record<string, string> = Object.fromEntries(
  Object.entries(COUNTRY_ALIASES).map(([k, v]) => [normalizeCountryLookup(k), v])
);

function normalizeCountryLookup(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/\.$/, "");
}

export function resolveCountryCode(name: string | null | undefined): string | null {
  if (!name) return null;
  const cleaned = normalizeCountryLookup(name);
  if (COUNTRY_NAME_TO_CODE[cleaned]) return COUNTRY_NAME_TO_CODE[cleaned]!;
  if (NORMALIZED_COUNTRY_ALIASES[cleaned]) return NORMALIZED_COUNTRY_ALIASES[cleaned]!;
  // Try "HEADING — suffix" forms by taking the part before an em dash.
  const dashIdx = cleaned.indexOf(" — ");
  if (dashIdx > 0) {
    const prefix = cleaned.slice(0, dashIdx).trim();
    if (COUNTRY_NAME_TO_CODE[prefix]) return COUNTRY_NAME_TO_CODE[prefix]!;
    if (NORMALIZED_COUNTRY_ALIASES[prefix]) return NORMALIZED_COUNTRY_ALIASES[prefix]!;
  }
  // Parenthetical form: "CONGO (REPUBLIC OF THE CONGO)"
  const paren = cleaned.match(/^([a-z][a-z .'-]+)\s*\(([^)]+)\)$/);
  if (paren) {
    const inner = paren[2]!.trim();
    if (COUNTRY_NAME_TO_CODE[inner]) return COUNTRY_NAME_TO_CODE[inner]!;
    if (NORMALIZED_COUNTRY_ALIASES[inner]) return NORMALIZED_COUNTRY_ALIASES[inner]!;
    const outer = paren[1]!.trim();
    if (COUNTRY_NAME_TO_CODE[outer]) return COUNTRY_NAME_TO_CODE[outer]!;
    if (NORMALIZED_COUNTRY_ALIASES[outer]) return NORMALIZED_COUNTRY_ALIASES[outer]!;
  }
  return null;
}

const COUNTRY_TEXT_ALIASES: Array<[string, string]> = (() => {
  const entries: Array<[string, string]> = [];
  for (const c of SEED_COUNTRIES) {
    if (c.code === "EU" || c.code === "AN") continue;
    entries.push([c.name.toLowerCase(), c.code]);
    entries.push([normalizeCountryLookup(c.name), c.code]);
  }
  for (const [alias, code] of Object.entries(COUNTRY_ALIASES)) {
    if (alias.includes(" — ")) continue;
    entries.push([alias, code]);
    entries.push([normalizeCountryLookup(alias), code]);
  }
  const extra: Array<[string, string]> = [
    ["côte d'ivoire", "CI"],
    ["cote d'ivoire", "CI"],
    ["türkiye", "TR"],
    ["turkiye", "TR"],
    ["são tomé and príncipe", "ST"],
    ["sao tome and principe", "ST"],
    ["curaçao", "CW"],
    ["czechia", "CZ"],
    ["czech republic", "CZ"],
    ["democratic republic of the congo", "CD"],
    ["republic of the congo", "CG"],
    ["federated states of micronesia", "FM"],
    ["timor-leste", "TL"],
    ["cape verde", "CV"],
    ["cabo verde", "CV"],
    ["vatican city", "VA"],
    ["holy see", "VA"],
    ["palestinian territories", "PS"],
    ["palestine", "PS"],
    ["north korea", "KP"],
    ["south korea", "KR"],
    ["russia", "RU"],
    ["vietnam", "VN"],
    ["laos", "LA"],
    ["brunei", "BN"],
    ["syria", "SY"],
    ["moldova", "MD"],
    ["tanzania", "TZ"],
    ["bolivia", "BO"],
    ["venezuela", "VE"],
    ["iran", "IR"],
    ["macedonia", "MK"],
    ["eswatini", "SZ"],
    ["swaziland", "SZ"],
    ["bosnia and herzegovina", "BA"],
    ["trinidad and tobago", "TT"],
    ["antigua and barbuda", "AG"],
    ["saint kitts and nevis", "KN"],
    ["saint lucia", "LC"],
    ["saint vincent and the grenadines", "VC"],
    ["são tomé and príncipe", "ST"],
    ["myanmar", "MM"],
    ["burma", "MM"],
    ["united states", "US"],
    ["united kingdom", "GB"],
    ["united arab emirates", "AE"],
    ["saudi arabia", "SA"],
    ["south africa", "ZA"],
    ["new zealand", "NZ"],
    ["sri lanka", "LK"],
    ["papua new guinea", "PG"],
    ["equatorial guinea", "GQ"],
    ["guinea-bissau", "GW"],
    ["dominican republic", "DO"],
    ["central african republic", "CF"],
    ["south sudan", "SS"],
    ["el salvador", "SV"],
    ["costa rica", "CR"],
    ["puerto rico", "PR"],
    ["solomon islands", "SB"],
    ["marshall islands", "MH"],
    ["faroe islands", "FO"],
    ["greenland", "GL"],
  ];
  entries.push(
    ...extra.map(
      ([alias, code]): [string, string] => [normalizeCountryLookup(alias), code]
    ),
    ...extra
  );
  // Deduplicate by alias, keeping first, then sort longest first for scanning.
  const seen = new Set<string>();
  const unique: Array<[string, string]> = [];
  for (const [alias, code] of entries) {
    const norm = normalizeCountryLookup(alias);
    if (seen.has(norm)) continue;
    seen.add(norm);
    unique.push([norm, code]);
  }
  return unique.sort((a, b) => b[0].length - a[0].length);
})();

function normalizeTextForCountry(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");
}

export function resolveCountryFromText(text: string | null | undefined): string | null {
  if (!text) return null;
  const lower = normalizeTextForCountry(text);
  for (const [alias, code] of COUNTRY_TEXT_ALIASES) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, "i");
    if (re.test(lower)) return code;
  }
  return null;
}

export function resolveCountryFromTextAll(text: string | null | undefined): string[] {
  if (!text) return [];
  const lower = normalizeTextForCountry(text);
  const found: string[] = [];
  for (const [alias, code] of COUNTRY_TEXT_ALIASES) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, "i");
    if (re.test(lower) && !found.includes(code)) found.push(code);
  }
  return found;
}

const EXTRA_REGION_SEEDS: Array<{
  country_code: string;
  admin1_code: string;
  name: string;
  region_type: string;
  default_timezone: string;
}> = [
  { country_code: "CA", admin1_code: "AB", name: "Alberta", region_type: "province", default_timezone: "America/Edmonton" },
  { country_code: "CA", admin1_code: "BC", name: "British Columbia", region_type: "province", default_timezone: "America/Vancouver" },
  { country_code: "CA", admin1_code: "MB", name: "Manitoba", region_type: "province", default_timezone: "America/Winnipeg" },
  { country_code: "CA", admin1_code: "NB", name: "New Brunswick", region_type: "province", default_timezone: "America/Moncton" },
  { country_code: "CA", admin1_code: "NL", name: "Newfoundland and Labrador", region_type: "province", default_timezone: "America/St_Johns" },
  { country_code: "CA", admin1_code: "NS", name: "Nova Scotia", region_type: "province", default_timezone: "America/Halifax" },
  { country_code: "CA", admin1_code: "NT", name: "Northwest Territories", region_type: "territory", default_timezone: "America/Yellowknife" },
  { country_code: "CA", admin1_code: "NU", name: "Nunavut", region_type: "territory", default_timezone: "America/Iqaluit" },
  { country_code: "CA", admin1_code: "ON", name: "Ontario", region_type: "province", default_timezone: "America/Toronto" },
  { country_code: "CA", admin1_code: "PE", name: "Prince Edward Island", region_type: "province", default_timezone: "America/Halifax" },
  { country_code: "CA", admin1_code: "QC", name: "Quebec", region_type: "province", default_timezone: "America/Toronto" },
  { country_code: "CA", admin1_code: "SK", name: "Saskatchewan", region_type: "province", default_timezone: "America/Regina" },
  { country_code: "CA", admin1_code: "YT", name: "Yukon", region_type: "territory", default_timezone: "America/Whitehorse" },
  { country_code: "AU", admin1_code: "ACT", name: "Australian Capital Territory", region_type: "territory", default_timezone: "Australia/Sydney" },
  { country_code: "AU", admin1_code: "NSW", name: "New South Wales", region_type: "state", default_timezone: "Australia/Sydney" },
  { country_code: "AU", admin1_code: "NT", name: "Northern Territory", region_type: "territory", default_timezone: "Australia/Darwin" },
  { country_code: "AU", admin1_code: "QLD", name: "Queensland", region_type: "state", default_timezone: "Australia/Brisbane" },
  { country_code: "AU", admin1_code: "SA", name: "South Australia", region_type: "state", default_timezone: "Australia/Adelaide" },
  { country_code: "AU", admin1_code: "TAS", name: "Tasmania", region_type: "state", default_timezone: "Australia/Hobart" },
  { country_code: "AU", admin1_code: "VIC", name: "Victoria", region_type: "state", default_timezone: "Australia/Melbourne" },
  { country_code: "AU", admin1_code: "WA", name: "Western Australia", region_type: "state", default_timezone: "Australia/Perth" },
  { country_code: "GB", admin1_code: "ENG", name: "England", region_type: "nation", default_timezone: "Europe/London" },
  { country_code: "GB", admin1_code: "NIR", name: "Northern Ireland", region_type: "nation", default_timezone: "Europe/London" },
  { country_code: "GB", admin1_code: "SCT", name: "Scotland", region_type: "nation", default_timezone: "Europe/London" },
  { country_code: "GB", admin1_code: "WLS", name: "Wales", region_type: "nation", default_timezone: "Europe/London" },
];

export async function ensureBaseGeographySeeded(
  v4GeoSnapshot?: Volume4GeographySnapshot
): Promise<{
  countries: number;
  regions: number;
  districts: number;
}> {
  const admin = createSupabaseAdminClient();
  const v4Geo = v4GeoSnapshot ?? { countries: [], subdivisions: [] };
  const iso3ByCode = new Map(v4Geo.countries.map((c) => [c.code, c.iso3]));
  const tzByCountry = new Map(SEED_COUNTRIES.map((c) => [c.code, c.default_timezone]));

  const countryRows: Database["public"]["Tables"]["countries"]["Insert"][] =
    SEED_COUNTRIES.map((c) => ({
      ...c,
      iso3: iso3ByCode.get(c.code) ?? null,
    }));

  const COUNTRY_CHUNK = 200;
  for (let i = 0; i < countryRows.length; i += COUNTRY_CHUNK) {
    const countriesRes = await admin
      .from("countries")
      .upsert(countryRows.slice(i, i + COUNTRY_CHUNK), { onConflict: "code" });
    if (countriesRes.error) {
      throw new Error(`Failed to seed countries: ${countriesRes.error.message}`);
    }
  }

  const baseRegions: Database["public"]["Tables"]["administrative_regions"]["Insert"][] = [
    ...INDIA_STATES_AND_UTS.map((s) => ({
      country_code: "IN",
      admin1_code: s.code,
      name: s.name,
      region_type: s.type,
      default_timezone: "Asia/Kolkata",
    })),
    ...US_MAJOR_STATES.map((s) => ({
      country_code: "US",
      admin1_code: s.code,
      name: s.name,
      region_type: "state",
      default_timezone: "America/New_York",
    })),
    ...EXTRA_REGION_SEEDS,
  ];

  const normName = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const regionKeyMap = new Map<string, Database["public"]["Tables"]["administrative_regions"]["Insert"]>();
  const existingByNameKey = new Set<string>();
  for (const r of baseRegions) {
    regionKeyMap.set(`${r.country_code}|${r.admin1_code}`, r);
    existingByNameKey.add(`${r.country_code}|${normName(r.name)}`);
  }

  const shortCodeCountries = new Set(["IN", "US", "CA", "AU", "GB"]);
  for (const sub of v4Geo.subdivisions) {
    const stripped = sub.admin1Code.startsWith(`${sub.countryCode}-`)
      ? sub.admin1Code.slice(sub.countryCode.length + 1)
      : sub.admin1Code;
    // Avoid duplicating short-code regions (e.g. IN-TN vs TN, IN-OD vs OR, US-CA vs CA).
    if (
      shortCodeCountries.has(sub.countryCode) &&
      (regionKeyMap.has(`${sub.countryCode}|${stripped}`) ||
        existingByNameKey.has(`${sub.countryCode}|${normName(sub.name)}`))
    ) {
      continue;
    }
    const mapKey = `${sub.countryCode}|${sub.admin1Code}`;
    if (!regionKeyMap.has(mapKey)) {
      regionKeyMap.set(mapKey, {
        country_code: sub.countryCode,
        admin1_code: sub.admin1Code,
        name: sub.name,
        region_type: sub.regionType,
        default_timezone: tzByCountry.get(sub.countryCode) ?? "UTC",
      });
    }
  }

  const regionRows = [...regionKeyMap.values()];
  const REGION_CHUNK = 400;
  for (let i = 0; i < regionRows.length; i += REGION_CHUNK) {
    const regionsRes = await admin
      .from("administrative_regions")
      .upsert(regionRows.slice(i, i + REGION_CHUNK), {
        onConflict: "country_code,admin1_code",
      });
    if (regionsRes.error) {
      throw new Error(
        `Failed to seed administrative regions: ${regionsRes.error.message}`
      );
    }
  }

  const tnRegionRes = await admin
    .from("administrative_regions")
    .select("id")
    .eq("country_code", "IN")
    .eq("admin1_code", "TN")
    .maybeSingle();
  if (tnRegionRes.error) {
    throw new Error(
      `Failed to load Tamil Nadu region: ${tnRegionRes.error.message}`
    );
  }
  const tnRegion = tnRegionRes.data;
  if (!tnRegion) {
    throw new Error("Tamil Nadu region missing after seeding");
  }

  const districtsRes = await admin.from("districts").upsert(
    TAMIL_NADU_DISTRICTS.map((d) => ({
      country_code: "IN",
      region_id: tnRegion.id,
      admin2_code: d.code,
      name: d.name,
      active: true,
      notes:
        d.code === "KKL"
          ? "Formed 2019 from Villupuram district; includes Koovagam & Ulundurpet."
          : null,
    })),
    { onConflict: "country_code,region_id,admin2_code" }
  );
  if (districtsRes.error) {
    throw new Error(`Failed to seed Tamil Nadu districts: ${districtsRes.error.message}`);
  }

  const calendarsRes = await admin.from("global_calendars").upsert(
    [
      {
        slug: "global-un-observances",
        name: "Global UN & International Observances",
        description: "Worldwide awareness days, UNESCO dates & international cycles",
        calendar_type: "observance",
        default_calendar_system: "gregorian",
      },
      {
        slug: "global-national-days",
        name: "World National Days & State Anniversaries",
        description: "Global national days directory across nations",
        calendar_type: "country",
        default_calendar_system: "gregorian",
      },
      {
        slug: "india-national-states",
        name: "India National & State Festivals",
        description: "Indian national holidays and 36 states/UT cultural celebrations",
        calendar_type: "country",
        country_code: "IN",
        default_calendar_system: "hindu_lunisolar",
      },
      {
        slug: "tamil-nadu-38-districts",
        name: "Tamil Nadu State & 38-District Calendar",
        description: "Notified Tamil Nadu public holidays and district temple/cultural festivals",
        calendar_type: "state",
        country_code: "IN",
        region_id: tnRegion.id,
        default_calendar_system: "tamil",
      },
    ],
    { onConflict: "slug" }
  );
  if (calendarsRes.error) {
    throw new Error(
      `Failed to seed global calendars: ${calendarsRes.error.message}`
    );
  }

  return {
    countries: countryRows.length,
    regions: regionRows.length,
    districts: TAMIL_NADU_DISTRICTS.length,
  };
}
