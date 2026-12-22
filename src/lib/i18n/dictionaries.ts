export type SupportedLocale = "en" | "ta";

export interface TranslationDictionary {
  appName: string;
  brandLine: string;
  nav: {
    dashboard: string;
    today: string;
    tasks: string;
    calendar: string;
    search: string;
    integrations: string;
    analytics: string;
    trash: string;
    settings: string;
  };
  actions: {
    quickAdd: string;
    askAi: string;
    signOut: string;
    save: string;
    cancel: string;
    create: string;
    edit: string;
    delete: string;
    restore: string;
    searchPlaceholder: string;
  };
  calendar: {
    day: string;
    workWeek: string;
    week: string;
    month: string;
    year: string;
    agenda: string;
    schedule: string;
    list: string;
    customRange: string;
    today: string;
    newEvent: string;
    findTime: string;
    myCalendars: string;
    globalLayers: string;
    personalLayer: string;
    globalHolidayLayer: string;
    regionalFestivalLayer: string;
    observanceLayer: string;
    externalSyncLayer: string;
  };
  onboarding: {
    welcomeTitle: string;
    welcomeBody: string;
    country: string;
    state: string;
    district: string;
    city: string;
    timezone: string;
    language: string;
    locationPermissionTitle: string;
    locationPermissionBody: string;
    allowLocation: string;
    useManualLocation: string;
    skipPreciseLocation: string;
    completeSetup: string;
  };
  publicSite: {
    signIn: string;
    createAccount: string;
    exploreBlog: string;
    faqs: string;
    contactUs: string;
    privacyPolicy: string;
    apiDocs: string;
  };
}

export const DICTIONARIES: Record<SupportedLocale, TranslationDictionary> = {
  en: {
    appName: "IN NET Calendar",
    brandLine: "powered by IN NET CREATIONS",
    nav: {
      dashboard: "Dashboard",
      today: "Today",
      tasks: "Tasks",
      calendar: "Calendar",
      search: "Search",
      integrations: "Integrations",
      analytics: "Analytics",
      trash: "Trash",
      settings: "Settings",
    },
    actions: {
      quickAdd: "Quick Add / Search",
      askAi: "Ask AI",
      signOut: "Sign out",
      save: "Save",
      cancel: "Cancel",
      create: "Create",
      edit: "Edit",
      delete: "Delete",
      restore: "Restore",
      searchPlaceholder: "Search tasks, events, festivals...",
    },
    calendar: {
      day: "Day",
      workWeek: "Work Week",
      week: "Week",
      month: "Month",
      year: "Year",
      agenda: "Agenda",
      schedule: "Schedule",
      list: "List",
      customRange: "Custom",
      today: "Today",
      newEvent: "New Event",
      findTime: "Find Time",
      myCalendars: "My Calendars",
      globalLayers: "Global & Regional Layers",
      personalLayer: "Personal",
      globalHolidayLayer: "Global Holiday",
      regionalFestivalLayer: "Regional Festival",
      observanceLayer: "Observance",
      externalSyncLayer: "External Sync",
    },
    onboarding: {
      welcomeTitle: "Welcome to IN NET Calendar",
      welcomeBody:
        "Choose your region and preferences to personalize public holidays, cultural festivals, and event recommendations.",
      country: "Country",
      state: "State / Province",
      district: "District / Region",
      city: "City / Locality",
      timezone: "Preferred Time Zone",
      language: "Preferred Language",
      locationPermissionTitle: "Device Location Permission (Optional)",
      locationPermissionBody:
        "We only use coarse location when you opt in to pre-fill your country, state, or district and surface nearby festivals. You can switch or clear locations anytime.",
      allowLocation: "Allow location access",
      useManualLocation: "Use selected location manually",
      skipPreciseLocation: "Skip precise location",
      completeSetup: "Enter Workspace",
    },
    publicSite: {
      signIn: "Sign in",
      createAccount: "Create account",
      exploreBlog: "Blog & Updates",
      faqs: "FAQs",
      contactUs: "Contact & Enquiries",
      privacyPolicy: "Privacy Policy",
      apiDocs: "API & MCP Docs",
    },
  },
  ta: {
    appName: "இன் நெட் நாள்காட்டி",
    brandLine: "IN NET CREATIONS வழங்கும்",
    nav: {
      dashboard: "முகப்பு",
      today: "இன்று",
      tasks: "பணிகள்",
      calendar: "நாள்காட்டி",
      search: "தேடல்",
      integrations: "இணைப்புகள்",
      analytics: "பகுப்பாய்வு",
      trash: "குப்பை",
      settings: "அமைப்புகள்",
    },
    actions: {
      quickAdd: "விரைவு சேர்ப்பு / தேடல்",
      askAi: "AI உதவியாளர்",
      signOut: "வெளியேறு",
      save: "சேமி",
      cancel: "ரத்து செய்",
      create: "உருவாக்கு",
      edit: "திருத்து",
      delete: "நீக்கு",
      restore: "மீட்டெடு",
      searchPlaceholder: "பணிகள், நிகழ்வுகள், திருவிழாக்களைத் தேடுங்கள்...",
    },
    calendar: {
      day: "நாள்",
      workWeek: "வேலை வாரம்",
      week: "வாரம்",
      month: "மாதம்",
      year: "ஆண்டு",
      agenda: "நிகழ்ச்சி நிரல்",
      schedule: "அட்டவணை",
      list: "பட்டியல்",
      customRange: "தனிப்பயன்",
      today: "இன்று",
      newEvent: "புதிய நிகழ்வு",
      findTime: "நேரம் கண்டறி",
      myCalendars: "என் நாள்காட்டிகள்",
      globalLayers: "உலக மற்றும் பிராந்திய அடுக்குகள்",
      personalLayer: "தனிப்பட்ட",
      globalHolidayLayer: "பொது விடுமுறை",
      regionalFestivalLayer: "பிராந்திய திருவிழா",
      observanceLayer: "சிறப்பு நாள்",
      externalSyncLayer: "வெளிப்புற ஒத்திசைவு",
    },
    onboarding: {
      welcomeTitle: "இன் நெட் நாள்காட்டிக்கு நல்வரவு",
      welcomeBody:
        "விடுமுறை நாட்கள், பிராந்திய திருவிழாக்கள் மற்றும் நிகழ்வு பரிந்துரைகளைப் பெற உங்கள் நாடு மற்றும் மாநிலத்தைத் தேர்ந்தெடுக்கவும்.",
      country: "நாடு",
      state: "மாநிலம் / மாகாணம்",
      district: "மாவட்டம் / பகுதி",
      city: "நகரம் / ஊர்",
      timezone: "நேர மண்டலம்",
      language: "மொழி",
      locationPermissionTitle: "சாதன இருப்பிட அனுமதி (விருப்பத்தேர்வு)",
      locationPermissionBody:
        "அருகிலுள்ள விழாக்கள் மற்றும் பிராந்திய நிகழ்வுகளைக் கண்டறிய மட்டுமே இருப்பிடம் பயன்படுத்தப்படும். எப்போது வேண்டுமானாலும் மாற்றலாம்.",
      allowLocation: "இருப்பிட அனுமதி வழங்கு",
      useManualLocation: "தேர்ந்தெடுத்த இடத்தைப் பயன்படுத்து",
      skipPreciseLocation: "துல்லிய இடத்தைத் தவிர்",
      completeSetup: "பணியிடத்திற்குள் செல்லவும்",
    },
    publicSite: {
      signIn: "உள்நுழைய",
      createAccount: "கணக்கு தொடங்கு",
      exploreBlog: "வலைப்பதிவு",
      faqs: "கேள்வி பதில்",
      contactUs: "தொடர்பு கொள்ள",
      privacyPolicy: "தனியுரிமைக் கொள்கை",
      apiDocs: "API ஆவணம்",
    },
  },
};

export function resolveLocale(lang?: string | null): SupportedLocale {
  return lang === "ta" ? "ta" : "en";
}

export function getDictionary(lang?: string | null): TranslationDictionary {
  return DICTIONARIES[resolveLocale(lang)];
}
