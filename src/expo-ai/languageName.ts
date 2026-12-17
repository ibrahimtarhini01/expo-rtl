// English names, for engines without Intl.DisplayNames (Hermes has none).
// prettier-ignore
const NAMES: Record<string, string> = {
  af: "Afrikaans", am: "Amharic", ar: "Arabic", as: "Assamese", az: "Azerbaijani",
  be: "Belarusian", bg: "Bulgarian", bn: "Bangla", bo: "Tibetan", bs: "Bosnian", ca: "Catalan",
  cs: "Czech", cy: "Welsh", da: "Danish", de: "German", el: "Greek", en: "English",
  eo: "Esperanto", es: "Spanish", et: "Estonian", eu: "Basque", fa: "Persian", ff: "Fula",
  fi: "Finnish", fil: "Filipino", fo: "Faroese", fr: "French", fy: "Western Frisian", ga: "Irish",
  gd: "Scottish Gaelic", gl: "Galician", gu: "Gujarati", ha: "Hausa", haw: "Hawaiian",
  he: "Hebrew", hi: "Hindi", hr: "Croatian", ht: "Haitian Creole", hu: "Hungarian", hy: "Armenian",
  id: "Indonesian", ig: "Igbo", is: "Icelandic", it: "Italian", ja: "Japanese", jv: "Javanese",
  ka: "Georgian", kk: "Kazakh", km: "Khmer", kn: "Kannada", ko: "Korean", ku: "Kurdish",
  ky: "Kyrgyz", la: "Latin", lb: "Luxembourgish", lg: "Ganda", ln: "Lingala", lo: "Lao",
  lt: "Lithuanian", lv: "Latvian", mg: "Malagasy", mi: "Māori", mk: "Macedonian", ml: "Malayalam",
  mn: "Mongolian", mr: "Marathi", ms: "Malay", mt: "Maltese", my: "Burmese",
  nb: "Norwegian Bokmål", ne: "Nepali", nl: "Dutch", nn: "Norwegian Nynorsk", no: "Norwegian",
  ny: "Nyanja", om: "Oromo", or: "Odia", pa: "Punjabi", pl: "Polish", ps: "Pashto",
  pt: "Portuguese", qu: "Quechua", ro: "Romanian", ru: "Russian", rw: "Kinyarwanda", sd: "Sindhi",
  si: "Sinhala", sk: "Slovak", sl: "Slovenian", sm: "Samoan", sn: "Shona", so: "Somali",
  sq: "Albanian", sr: "Serbian", st: "Southern Sotho", su: "Sundanese", sv: "Swedish",
  sw: "Swahili", ta: "Tamil", te: "Telugu", tg: "Tajik", th: "Thai", ti: "Tigrinya", tk: "Turkmen",
  tr: "Turkish", tt: "Tatar", ug: "Uyghur", uk: "Ukrainian", ur: "Urdu", uz: "Uzbek",
  vi: "Vietnamese", wo: "Wolof", xh: "Xhosa", yi: "Yiddish", yo: "Yoruba", yue: "Cantonese",
  zh: "Chinese", zu: "Zulu",
  // Older codes that are still around
  in: "Indonesian", iw: "Hebrew", ji: "Yiddish", jw: "Javanese", mo: "Romanian", tl: "Filipino",
};

// Scripts and regions that change what should be written, not just how it is spelled.
const VARIANTS: Record<string, Record<string, string>> = {
  zh: {
    hans: "Simplified Chinese", cn: "Simplified Chinese", sg: "Simplified Chinese",
    hant: "Traditional Chinese", tw: "Traditional Chinese", hk: "Traditional Chinese", mo: "Traditional Chinese",
  },
  pt: { br: "Brazilian Portuguese", pt: "European Portuguese" },
  sr: { latn: "Serbian (Latin script)" },
};

const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;

function intlName(locale: string): string | null {
  if (typeof Intl === "undefined" || typeof Intl.DisplayNames !== "function") return null;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(locale);
    // An engine without the data answers with the tag itself
    return name && name.toLowerCase() !== locale.toLowerCase() ? name : null;
  } catch {
    return null;
  }
}

function builtInName(locale: string): string | null {
  const [language, ...subtags] = locale.toLowerCase().split(/[-_]/);
  const variants = own(VARIANTS, language);
  if (variants) {
    // The script comes before the region in a tag, so it wins.
    for (const subtag of subtags) {
      if (subtag.length === 1) break; // extensions, such as -u-nu-latn, start here
      const name = own(variants, subtag);
      if (name) return name;
    }
  }
  return own(NAMES, language) ?? null;
}

/**
 * The English name of a locale's language, for the model's instructions.
 * @internal
 */
export function languageName(locale: string): string {
  return intlName(locale) ?? builtInName(locale) ?? locale;
}
