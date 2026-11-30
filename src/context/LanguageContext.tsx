import React, { createContext, useContext, useState, useEffect } from "react";

export type SupportedLocale = "en" | "hi" | "mr" | "ta" | "te";

const UI_DICTIONARY: Record<string, Record<SupportedLocale, string>> = {
  "Check My Eligibility": {
    en: "Check My Eligibility",
    hi: "मेरी पात्रता जाँचें",
    mr: "माझी पात्रता तपासा",
    ta: "எனது தகுதியை சரிபார்க்கவும்",
    te: "నా అర్हతను తనిఖी చేయండి",
  },
  "Speak Your Profile (Wispr Flow)": {
    en: "Speak Your Profile (Wispr Flow)",
    hi: "बोलकर प्रोफ़ाइल भरें (Wispr Flow)",
    mr: "बोलून प्रोफाइल भरा (Wispr Flow)",
    ta: "குரல் மூலம் சுயவிவரம் (Wispr Flow)",
    te: "வாய்ஸ் ద్వారా ప్రొఫైల్ (Wispr Flow)",
  },
  Home: { en: "Home", hi: "होम", mr: "मुख्य पृष्ठ", ta: "முகப்பு", te: "హోమ్" },
  "Find Scheme": {
    en: "Find Scheme",
    hi: "योजना खोजें",
    mr: "योजना शोधा",
    ta: "திட்டத்தைக் கண்டறி",
    te: "పథకాన్ని కనుగొనండి",
  },
  Results: { en: "Results", hi: "परिणाम", mr: "निकाल", ta: "முடிவுகள்", te: "ఫలితాలు" },
  Affordability: {
    en: "Affordability",
    hi: "वहनीयता (EMI)",
    mr: "परवडणारी क्षमता (EMI)",
    ta: "மாதாந்திர தவணை (EMI)",
    te: "EMI & స్థోమత",
  },
  "Readiness & OCR": {
    en: "Readiness & OCR",
    hi: "दस्तावेज़ एवं OCR",
    mr: "कागदपत्रे व OCR",
    ta: "ஆவணங்கள் & OCR",
    te: "పత్రాలు & OCR",
  },
  Partners: {
    en: "Partners",
    hi: "साझेदार (SCA)",
    mr: "चॅनल पार्टनर (SCA)",
    ta: "முகமைகள் (SCA)",
    te: "భాగస్వాములు (SCA)",
  },
  Privacy: {
    en: "Privacy & Consent",
    hi: "गोपनीयता एवं सहमति",
    mr: "गोपनीयता आणि संमती",
    ta: "தனியுரிமை & ஒப்புதல்",
    te: "గోప్యత & సమ్మతి",
  },
  "This is what we heard": {
    en: "This is what we heard — Check or edit each value before applying",
    hi: "हमने यह सुना — लागू करने से पहले प्रत्येक मान की जाँच करें या सुधारें",
    mr: "आम्ही हे ऐकले — लागू करण्यापूर्वी प्रत्येक माहिती तपासा किंवा बदला",
    ta: "நாங்கள் கேட்டது இதுதான் — பயன்படுத்துவதற்கு முன் சரிபார்க்கவும்",
    te: "మేము విన్నది ఇదే — ఉపయోగించే ముందు సరిచూసుకోండి",
  },
  "We need one more detail. This is not a rejection.": {
    en: "We need one more detail. This is not a rejection.",
    hi: "हमें एक और जानकारी चाहिए। यह अस्वीकृति (रिजेक्शन) नहीं है।",
    mr: "आम्हाला आणखी एका तपशीलाची आवश्यकता आहे. हा नकार नाही.",
    ta: "மேலும் ஒரு தகவல் தேவை. இது நிராகரிப்பு அல்ல.",
    te: "మాకు మరొక వివరం కావాలి. ఇది తిరస్కరణ కాదు.",
  },
  "Sample data — not a real applicant or verified scheme result.": {
    en: "Sample data — not a real applicant or verified scheme result.",
    hi: "नमूना (सैंपल) डेटा — यह वास्तविक आवेदक या सत्यापित योजना परिणाम नहीं है।",
    mr: "नमुना डेटा — वास्तविक अर्जदार किंवा सत्यापित योजना निकाल नाही.",
    ta: "மாதிரி தரவு — உண்மையான விண்ணப்பதாரர் அல்லது சரிபார்க்கப்பட்ட முடிவு அல்ல.",
    te: "নమూనా డేటా — నిజమైన దరఖాస్తుదారు లేదా ధృవీకరించబడిన ఫలితం కాదు.",
  },
};

interface LanguageContextValue {
  language: SupportedLocale;
  setLanguage: (lang: SupportedLocale) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => {},
  t: (k) => k,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLocale>(() => {
    const saved = localStorage.getItem("schemelens_v32_lang") as SupportedLocale | null;
    return saved && ["en", "hi", "mr", "ta", "te"].includes(saved) ? saved : "en";
  });

  const setLanguage = (lang: SupportedLocale) => {
    setLanguageState(lang);
    localStorage.setItem("schemelens_v32_lang", lang);
    document.documentElement.lang = lang;
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = (key: string): string => {
    return UI_DICTIONARY[key]?.[language] || UI_DICTIONARY[key]?.en || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
