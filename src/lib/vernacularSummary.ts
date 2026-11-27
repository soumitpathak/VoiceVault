import { ClinicFields, FieldOpsFields, StructuredFields, WorkspaceMode } from '../types/voicevault';

export type SummaryLanguageCode = 'en' | 'hi' | 'kn' | 'ta' | 'te' | 'mr';

export interface SummaryLanguageOption {
  code: SummaryLanguageCode;
  label: string;
  nativeLabel: string;
  speechLocale: string;
}

export const SUMMARY_LANGUAGES: SummaryLanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLocale: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', speechLocale: 'ta-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', speechLocale: 'mr-IN' },
];

interface LocalizedLabels {
  clinicHeader: string;
  loggedBy: string;
  chiefComplaint: string;
  symptoms: string;
  prescriptions: string;
  labOrders: string;
  followUp: string;
  clinicClosing: string;
  fieldHeader: string;
  zone: string;
  damagedSkus: string;
  stockVariance: string;
  safetyHazards: string;
  equipment: string;
  dispatch: string;
  none: string;
}

const LABELS: Record<SummaryLanguageCode, LocalizedLabels> = {
  en: {
    clinicHeader: 'Consultation Summary',
    loggedBy: 'Logged by',
    chiefComplaint: 'Chief Complaint',
    symptoms: 'Symptoms & Findings',
    prescriptions: 'Prescription',
    labOrders: 'Lab Tests',
    followUp: 'Care & Follow-Up',
    clinicClosing: 'Please reply here if symptoms worsen or new warning signs appear.',
    fieldHeader: 'SHIFT HANDOVER LOG',
    zone: 'Zone / Facility',
    damagedSkus: 'Damaged SKUs',
    stockVariance: 'Stock Discrepancies',
    safetyHazards: 'Safety Hazards',
    equipment: 'Equipment Checks',
    dispatch: 'Dispatch Status / Delays',
    none: 'None',
  },
  hi: {
    clinicHeader: 'परामर्श सारांश (Consultation Summary)',
    loggedBy: 'दर्जकर्ता',
    chiefComplaint: 'मुख्य समस्या',
    symptoms: 'लक्षण एवं जांच',
    prescriptions: 'दवाइयाँ (Prescription)',
    labOrders: 'लैब जांच (Lab Tests)',
    followUp: 'देखभाल और सलाह',
    clinicClosing: 'यदि लक्षण बढ़ें या कोई नई परेशानी हो तो कृपया तुरंत यहाँ संदेश भेजें या क्लिनिक आएं।',
    fieldHeader: 'शिफ्ट हैंडओवर लॉग (SHIFT HANDOVER)',
    zone: 'ज़ोन / लोडिंग बे',
    damagedSkus: 'क्षतिग्रस्त SKU',
    stockVariance: 'स्टॉक अंतर (Shortage)',
    safetyHazards: 'सुरक्षा चेतावनी (Safety Hazard)',
    equipment: 'उपकरण जांच',
    dispatch: 'डिस्पैच स्थिति / देरी',
    none: 'कोई नहीं',
  },
  kn: {
    clinicHeader: 'ವೈದ್ಯಕೀಯ ಸಲಹಾ ಸಾರಾಂಶ (Consultation Summary)',
    loggedBy: 'ದಾಖಲಿಸಿದವರು',
    chiefComplaint: 'ಮುಖ್ಯ ತೊಂದರೆ',
    symptoms: 'ಲಕ್ಷಣಗಳು',
    prescriptions: 'ಔಷಧಿಗಳು (Prescription)',
    labOrders: 'ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಗಳು',
    followUp: 'ಆರೈಕೆ ಮತ್ತು ಮುಂದಿನ ಸಲಹೆ',
    clinicClosing: 'ಲಕ್ಷಣಗಳು ಹೆಚ್ಚಾದರೆ ಅಥವಾ ಹೊಸ ತೊಂದರೆ ಕಂಡುಬಂದರೆ ದಯವಿಟ್ಟು ತಕ್ಷಣ ಇಲ್ಲಿ ತಿಳಿಸಿ.',
    fieldHeader: 'ಶಿಫ್ಟ್ ಹ್ಯಾಂಡ್‌ಓವರ್ ಲಾಗ್ (SHIFT HANDOVER)',
    zone: 'ವಲಯ / ಲೋಡಿಂಗ್ ಬೇ',
    damagedSkus: 'ಹಾನಿಗೊಳಗಾದ SKU',
    stockVariance: 'ಸ್ಟಾಕ್ ವ್ಯತ್ಯಾಸ',
    safetyHazards: 'ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ',
    equipment: 'ಉಪಕರಣ ಪರಿಶೀಲನೆ',
    dispatch: 'ಡಿಸ್ಪ್ಯಾಚ್ ಸ್ಥಿತಿ / ವಿಳಂಬ',
    none: 'ಯಾವುದೂ ಇಲ್ಲ',
  },
  ta: {
    clinicHeader: 'மருத்துவ ஆலோசனை சுருக்கம் (Consultation Summary)',
    loggedBy: 'பதிவு செய்தவர்',
    chiefComplaint: 'முக்கிய புகார்',
    symptoms: 'அறிகுறிகள்',
    prescriptions: 'மருந்துகள் (Prescription)',
    labOrders: 'ஆய்வக பரிசோதனைகள்',
    followUp: 'பராமரிப்பு மற்றும் தொடர் ஆலோசனை',
    clinicClosing: 'அறிகுறிகள் அதிகரித்தால் அல்லது புதிய அறிகுறிகள் தோன்றினால் உடனடியாக இங்கே பதில் அனுப்பவும்.',
    fieldHeader: 'ஷிப்ட் ஒப்படைப்பு பதிவு (SHIFT HANDOVER)',
    zone: 'மண்டலம் / லோடிங் பே',
    damagedSkus: 'சேதமடைந்த SKU',
    stockVariance: 'சரக்கு வேறுபாடு',
    safetyHazards: 'பாதுகாப்பு எச்சரிக்கை',
    equipment: 'உபகரண சரிபார்ப்பு',
    dispatch: 'அனுப்புதல் நிலை / தாமதம்',
    none: 'ஏதுமில்லை',
  },
  te: {
    clinicHeader: 'వైద్య సంప్రదింపు సారాంశం (Consultation Summary)',
    loggedBy: 'నమోదు చేసినవారు',
    chiefComplaint: 'ప్రధాన సమస్య',
    symptoms: 'లక్షణాలు',
    prescriptions: 'మందులు (Prescription)',
    labOrders: 'ల్యాబ్ పరీక్షలు',
    followUp: 'జాగ్రత్తలు మరియు ఫాలో-అప్',
    clinicClosing: 'లక్షణాలు పెరిగితే లేదా కొత్త ఇబ్బందులు కనిపిస్తే దయచేసి వెంటనే ఇక్కడ తెలియజేయండి.',
    fieldHeader: 'షిఫ్ట్ హ్యాండోవర్ లాగ్ (SHIFT HANDOVER)',
    zone: 'జోన్ / లోడింగ్ బే',
    damagedSkus: 'దెబ్బతిన్న SKUలు',
    stockVariance: 'స్టాక్ తేడా',
    safetyHazards: 'భద్రతా హెచ్చరిక',
    equipment: 'పరికరాల తనిఖీ',
    dispatch: 'డిస్పాచ్ స్థితి / ఆలస్యం',
    none: 'ఏదీ లేదు',
  },
  mr: {
    clinicHeader: 'तपासणी सारांश (Consultation Summary)',
    loggedBy: 'नोंदणीकर्ता',
    chiefComplaint: 'मुख्य तक्रार',
    symptoms: 'लक्षणे आणि तपासणी',
    prescriptions: 'औषधे (Prescription)',
    labOrders: 'लॅब चाचण्या',
    followUp: 'काळजी आणि पुढील सल्ला',
    clinicClosing: 'लक्षणे वाढल्यास किंवा नवीन त्रास झाल्यास कृपया तात्काळ येथे कळवा किंवा क्लिनिकला भेट द्या.',
    fieldHeader: 'शिफ्ट हँडओव्हर लॉग (SHIFT HANDOVER)',
    zone: 'झोन / लोडिंग बे',
    damagedSkus: 'नुकसान झालेले SKU',
    stockVariance: 'स्टॉक तफावत',
    safetyHazards: 'सुरक्षा धोका (Safety Hazard)',
    equipment: 'उपकरण तपासणी',
    dispatch: 'डिस्पॅच स्थिती / विलंब',
    none: 'काही नाही',
  },
};

const PHRASE_GLOSSARY: Record<Exclude<SummaryLanguageCode, 'en'>, Array<[RegExp, string]>> = {
  hi: [
    [/High-Grade Fever/gi, 'तेज़ बुखार (High-Grade Fever)'],
    [/Abdominal Pain/gi, 'पेट दर्द (Abdominal Pain)'],
    [/Pharyngitis \/ Sore Throat/gi, 'गले में दर्द (Sore Throat)'],
    [/Gastric Acidity \(GERD\)/gi, 'गैस और एसिडिटी (Acidity)'],
    [/twice daily after food for three days/gi, 'दिन में 2 बार भोजन के बाद 3 दिन तक'],
    [/twice daily after food/gi, 'दिन में 2 बार भोजन के बाद'],
    [/before meals/gi, 'भोजन से पहले'],
    [/Stock Shortage \(Manifest Variance\)/gi, 'स्टॉक कम है (Stock Shortage)'],
    [/Dispatch Delay/gi, 'गाड़ी / डिस्पैच में देरी (Dispatch Delay)'],
    [/None prescribed/gi, 'कोई दवा नहीं'],
    [/None ordered/gi, 'कोई जांच नहीं'],
    [/No active safety hazards flagged/gi, 'कोई सुरक्षा खतरा नहीं'],
    [/On schedule — no dispatch delays/gi, 'समय पर — कोई देरी नहीं'],
  ],
  kn: [
    [/High-Grade Fever/gi, 'ತೀವ್ರ ಜ್ವರ (High-Grade Fever)'],
    [/Abdominal Pain/gi, 'ಹೊಟ್ಟೆ ನೋವು (Abdominal Pain)'],
    [/Pharyngitis \/ Sore Throat/gi, 'ಗಂಟಲು ನೋವು (Sore Throat)'],
    [/twice daily after food for three days/gi, 'ದಿನಕ್ಕೆ 2 ಬಾರಿ ಊಟದ ನಂತರ 3 ದಿನಗಳವರೆಗೆ'],
    [/twice daily after food/gi, 'ದಿನಕ್ಕೆ 2 ಬಾರಿ ಊಟದ ನಂತರ'],
    [/Stock Shortage \(Manifest Variance\)/gi, 'ಸ್ಟಾಕ್ ಕೊರತೆ (Stock Shortage)'],
    [/Dispatch Delay/gi, 'ಡಿಸ್ಪ್ಯಾಚ್ ವಿಳಂಬ (Dispatch Delay)'],
    [/None prescribed/gi, 'ಯಾವುದೇ ಔಷಧಿ ಇಲ್ಲ'],
    [/None ordered/gi, 'ಯಾವುದೇ ಪರೀಕ್ಷೆ ಇಲ್ಲ'],
    [/No active safety hazards flagged/gi, 'ಯಾವುದೇ ಸುರಕ್ಷತಾ ಅಪಾಯವಿಲ್ಲ'],
  ],
  ta: [
    [/High-Grade Fever/gi, 'அதிக காய்ச்சல் (High-Grade Fever)'],
    [/Abdominal Pain/gi, 'வயிற்று வலி (Abdominal Pain)'],
    [/Pharyngitis \/ Sore Throat/gi, 'தொண்டை வலி (Sore Throat)'],
    [/twice daily after food for three days/gi, 'தினமும் 2 முறை உணவுக்குப் பின் 3 நாட்களுக்கு'],
    [/twice daily after food/gi, 'தினமும் 2 முறை உணவுக்குப் பின்'],
    [/Stock Shortage \(Manifest Variance\)/gi, 'சரக்கு குறைபாடு (Stock Shortage)'],
    [/Dispatch Delay/gi, 'அனுப்புதல் தாமதம் (Dispatch Delay)'],
    [/None prescribed/gi, 'மருந்து எதுவும் இல்லை'],
    [/None ordered/gi, 'பரிசோதனை எதுவும் இல்லை'],
  ],
  te: [
    [/High-Grade Fever/gi, 'తీవ్రమైన జ్వరం (High-Grade Fever)'],
    [/Abdominal Pain/gi, 'కడుపు నొప్పి (Abdominal Pain)'],
    [/Pharyngitis \/ Sore Throat/gi, 'గొంతు నొప్పి (Sore Throat)'],
    [/twice daily after food for three days/gi, 'రోజుకు 2 సార్లు భోజనం తర్వాత 3 రోజులు'],
    [/twice daily after food/gi, 'రోజుకు 2 సార్లు భోజనం తర్వాత'],
    [/Stock Shortage \(Manifest Variance\)/gi, 'స్టాక్ కొరత (Stock Shortage)'],
    [/Dispatch Delay/gi, 'డిస్పాచ్ ఆలస్యం (Dispatch Delay)'],
    [/None prescribed/gi, 'మందులు ఏవీ లేవు'],
    [/None ordered/gi, 'పరీక్షలు ఏవీ లేవు'],
  ],
  mr: [
    [/High-Grade Fever/gi, 'तीव्र ताप (High-Grade Fever)'],
    [/Abdominal Pain/gi, 'पोटदुखी (Abdominal Pain)'],
    [/Pharyngitis \/ Sore Throat/gi, 'घसादुखी (Sore Throat)'],
    [/twice daily after food for three days/gi, 'दिवसातून २ वेळा जेवणानंतर ३ दिवसांसाठी'],
    [/twice daily after food/gi, 'दिवसातून २ वेळा जेवणानंतर'],
    [/Stock Shortage \(Manifest Variance\)/gi, 'स्टॉक कमी आहे (Stock Shortage)'],
    [/Dispatch Delay/gi, 'गाडी / डिस्पॅच उशीर (Dispatch Delay)'],
    [/None prescribed/gi, 'औषधे नाहीत'],
    [/None ordered/gi, 'चाचण्या नाहीत'],
  ],
};

function applyLocalGlossary(text: string, lang: SummaryLanguageCode): string {
  if (lang === 'en' || !text) return text;
  let out = text;
  for (const [regex, replacement] of PHRASE_GLOSSARY[lang]) {
    out = out.replace(regex, replacement);
  }
  return out;
}

export function formatLocalizedSummaryLocal(
  mode: WorkspaceMode,
  fields: StructuredFields,
  role: string,
  authorName: string,
  lang: SummaryLanguageCode,
  recordRef?: string
): string {
  const L = LABELS[lang];
  const timestamp = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const cleanRef = recordRef?.trim();

  if (mode === 'clinic') {
    const c = fields as ClinicFields;
    return [
      `*${L.clinicHeader}* (${timestamp})`,
      ...(cleanRef ? [`*Patient Ref:* ${cleanRef}`] : []),
      `${L.loggedBy}: ${authorName} (${role})`,
      '',
      `*${L.chiefComplaint}:* ${applyLocalGlossary(c.chiefComplaint, lang) || '—'}`,
      `*${L.symptoms}:* ${applyLocalGlossary(c.symptoms, lang) || '—'}`,
      `*${L.prescriptions}:* ${applyLocalGlossary(c.prescriptions, lang) || L.none}`,
      `*${L.labOrders}:* ${applyLocalGlossary(c.labOrders, lang) || L.none}`,
      `*${L.followUp}:* ${applyLocalGlossary(c.followUpAdvice, lang) || '—'}`,
      '',
      L.clinicClosing,
    ].join('\n');
  }

  const f = fields as FieldOpsFields;
  return [
    `[${L.fieldHeader} · ${timestamp}]`,
    ...(cleanRef ? [`GRN / Shipment Ref: ${cleanRef}`] : []),
    `${L.loggedBy}: ${authorName} (${role})`,
    `${L.zone}: ${applyLocalGlossary(f.zoneFacility, lang) || '—'}`,
    `${L.damagedSkus}: ${applyLocalGlossary(f.damagedSkus, lang) || L.none}`,
    `${L.stockVariance}: ${applyLocalGlossary(f.stockDiscrepancies, lang) || L.none}`,
    `${L.safetyHazards}: ${applyLocalGlossary(f.safetyHazards, lang) || L.none}`,
    `${L.equipment}: ${applyLocalGlossary(f.equipmentChecks, lang) || '—'}`,
    `${L.dispatch}: ${applyLocalGlossary(f.dispatchDelays, lang) || L.none}`,
  ].join('\n');
}

let activeAudioEl: HTMLAudioElement | null = null;
let activePlaybackSeq = 0;

function speakWithBrowserFallback(
  cleaned: string,
  lang: SummaryLanguageCode,
  onStart: () => void,
  onEnd: () => void,
  onError: (msg: string) => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onError('Audio readback is not supported in this browser.');
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    const opt = SUMMARY_LANGUAGES.find((l) => l.code === lang) || SUMMARY_LANGUAGES[0];
    utterance.lang = opt.speechLocale;
    utterance.rate = 0.96;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === opt.speechLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = onStart;
    utterance.onend = onEnd;
    utterance.onerror = () => {
      onEnd();
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    onError('Unable to start audio playback.');
  }
}

export function speakSummaryAloud(
  text: string,
  lang: SummaryLanguageCode,
  onStart: () => void,
  onEnd: () => void,
  onError: (msg: string) => void,
  options?: {
    mode?: WorkspaceMode;
    preferServerTts?: boolean;
    onLoading?: () => void;
  }
): void {
  const cleaned = text.replace(/[*_`#[\]]/g, '').trim();
  if (!cleaned) {
    onError('Nothing to read aloud yet.');
    return;
  }

  stopSpeakingAloud();
  const seq = ++activePlaybackSeq;

  const shouldUseServerTts = options?.preferServerTts !== false;
  if (!shouldUseServerTts) {
    speakWithBrowserFallback(cleaned, lang, onStart, onEnd, onError);
    return;
  }

  options?.onLoading?.();

  fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: cleaned,
      language: lang,
      mode: options?.mode || 'clinic',
    }),
  })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error('Server TTS unavailable');
      }
      return res.json();
    })
    .then((data) => {
      if (seq !== activePlaybackSeq) return;
      if (typeof data?.audioBase64 !== 'string' || !data.audioBase64) {
        throw new Error('Empty audio payload');
      }
      const mime = typeof data.mimeType === 'string' ? data.mimeType : 'audio/wav';
      const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
      activeAudioEl = audio;
      audio.onplay = () => {
        if (seq === activePlaybackSeq) onStart();
      };
      audio.onended = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        if (seq === activePlaybackSeq) onEnd();
      };
      audio.onerror = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        if (seq === activePlaybackSeq) {
          speakWithBrowserFallback(cleaned, lang, onStart, onEnd, onError);
        }
      };
      return audio.play().catch(() => {
        if (activeAudioEl === audio) activeAudioEl = null;
        if (seq === activePlaybackSeq) {
          speakWithBrowserFallback(cleaned, lang, onStart, onEnd, onError);
        }
      });
    })
    .catch(() => {
      if (seq !== activePlaybackSeq) return;
      speakWithBrowserFallback(cleaned, lang, onStart, onEnd, onError);
    });
}

export function stopSpeakingAloud(): void {
  activePlaybackSeq++;
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
