import { symptomLabel } from './lib/parser.js';

export const T = {
  hi: {
    hello: 'नमस्ते कविता जी',
    role: 'आशा – रामपुर',
    greet: 'विज़िट के बारे में बताइए। माइक दबाइए।',
    tapToSpeak: 'माइक दबाकर बोलिए',
    listening: 'सुन रहे हैं… बोलिए',
    tapToStop: 'रोकने के लिए दबाइए',
    understanding: 'समझ रहे हैं…',
    notClear: 'आवाज़ साफ़ नहीं आई। फ़ोन मुँह के पास रख कर दोबारा बोलिए।',
    askName: 'किस के घर गई थीं?',
    askType: 'कौन सी विज़िट थी? गर्भवती, नवजात, टीका, TB या कुछ और?',
    confirmPatient: (n, v) => `क्या आप ${v} की ${n} की बात कर रही हैं?`,
    newPatient: (n) => `नई मरीज़ ${n}। सही है?`,
    implausible: (label, v) => `${label} ${v} सही नहीं लगता। दोबारा बताइए?`,
    isCorrect: 'क्या यह सही है?',
    whatChange: 'क्या बदलना है? बस सही बात बोलिए।',
    anythingElse: 'और कुछ बदलना है? सही है तो हाँ बोलिए।',
    saved: 'सेव हो गया।',
    danger: 'खतरे का संकेत। ANM को अलर्ट भेजा गया।',
    dangerOffline: 'खतरे का संकेत। नेटवर्क आते ही ANM को अलर्ट जाएगा।',
    maybeDanger: 'शायद खतरा है, ANM देख लेंगी।',
    offline: 'ऑफ़लाइन – बाद में सिंक होगा',
    synced: (n) => `${n} विज़िट सिंक हो गईं`,
    yesSave: 'हाँ, सेव करो',
    change: 'बदलो',
    yes: 'हाँ',
    no: 'नहीं',
    cancel: 'रद्द करें',
    typeHere: 'टाइप करें',
    typePlaceholder: 'जैसे: सुनीता देवी, 7 महीने, BP 150/100…',
    send: 'भेजें',
    samples: 'या ये उदाहरण दबाइए:',
    recent: 'हाल की विज़िट',
    noVisits: 'अभी कोई विज़िट नहीं',
    tabs: { record: 'रिकॉर्ड', patients: 'मरीज़', alerts: 'अलर्ट', summary: 'सारांश' },
    groups: { pregnant: 'गर्भवती', newborn: 'नवजात / बच्चे', tb: 'TB', other: 'अन्य' },
    searchByVoice: 'नाम बोलकर खोजिए',
    searchPlaceholder: 'नाम खोजें',
    visits: 'विज़िट',
    noAlerts: 'कोई अलर्ट नहीं। सब ठीक है।',
    sent: 'ANM को भेजा गया',
    pending: 'सिंक बाकी',
    maybe: 'शायद',
    month: 'इस महीने',
    totalVisits: 'कुल विज़िट',
    highRisk: 'हाई-रिस्क',
    incentive: 'अनुमानित प्रोत्साहन राशि',
    incentiveNote: '₹300 हर गर्भवती जाँच, ₹250 हर टीकाकरण',
    download: 'CSV डाउनलोड',
    readSummary: 'सारांश सुनाइए',
    summarySpeech: (n, r, inc) => `इस महीने ${n} विज़िट हुईं। ${r} हाई-रिस्क केस। अनुमानित प्रोत्साहन ${inc} रुपये।`,
    micDenied: 'माइक की इजाज़त नहीं मिली',
    micSteps: ['ऊपर ताले 🔒 के निशान को दबाइए', '"माइक्रोफ़ोन" पर "अनुमति दें" चुनिए', 'पेज दोबारा खोलिए'],
    noSpeech: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome में खोलिए, या टाइप करें।',
    settings: 'सेटिंग्स',
    apiKey: 'Claude API key (वैकल्पिक)',
    aiMode: (on) => (on ? 'AI समझ: Claude' : 'AI समझ: नियम-आधारित (ऑफ़लाइन भी चलता है)'),
    mute: 'आवाज़ बंद',
    simOffline: 'ऑफ़लाइन मोड (डेमो)',
    reset: 'डेमो डेटा रीसेट',
    close: 'बंद करें',
    ok: 'ठीक है',
    fields: {
      village: 'गाँव', visit_type: 'विज़िट', pregnancy_month: 'महीना', bp: 'BP', weight_kg: 'वज़न', temperature_f: 'तापमान',
      symptoms: 'लक्षण', medicines_status: 'दवाई', next_action: 'आगे', follow_up_date: 'अगली विज़िट',
    },
    vt: { antenatal: 'गर्भवती जाँच', postnatal: 'प्रसव के बाद', newborn: 'नवजात', immunization: 'टीकाकरण', tb_followup: 'TB फ़ॉलो-अप', general: 'सामान्य' },
    bpWord: 'BP', monthWord: 'महीने', tempWord: 'बुखार', weightWord: 'वज़न',
  },
  en: {
    hello: 'Namaste Kavita ji',
    role: 'ASHA – Rampur',
    greet: 'Tell me about the visit. Press the mic.',
    tapToSpeak: 'Tap the mic and speak',
    listening: 'Listening… speak now',
    tapToStop: 'Tap to stop',
    understanding: 'Understanding…',
    notClear: "Couldn't hear clearly. Hold the phone near your mouth and speak again.",
    askName: 'Whose house did you visit?',
    askType: 'What kind of visit? Pregnancy, newborn, vaccination, TB or other?',
    confirmPatient: (n, v) => `Do you mean ${n} from ${v}?`,
    newPatient: (n) => `New patient ${n}. Is that right?`,
    implausible: (label, v) => `${label} ${v} doesn't look right. Please say it again?`,
    isCorrect: 'Is this correct?',
    whatChange: 'What should I change? Just say the correct value.',
    anythingElse: 'Anything else to change? Say yes if it is correct.',
    saved: 'Saved.',
    danger: 'Danger sign. Alert sent to the ANM.',
    dangerOffline: 'Danger sign. The ANM will be alerted when network returns.',
    maybeDanger: 'Possible danger, the ANM will check.',
    offline: 'Offline – will sync later',
    synced: (n) => `${n} visits synced`,
    yesSave: 'Yes, save',
    change: 'Change',
    yes: 'Yes',
    no: 'No',
    cancel: 'Cancel',
    typeHere: 'Type instead',
    typePlaceholder: 'e.g. Sunita Devi, 7 months, BP 150/100…',
    send: 'Send',
    samples: 'Or tap an example:',
    recent: 'Recent visits',
    noVisits: 'No visits yet',
    tabs: { record: 'Record', patients: 'Patients', alerts: 'Alerts', summary: 'Summary' },
    groups: { pregnant: 'Pregnant', newborn: 'Newborn / children', tb: 'TB', other: 'Other' },
    searchByVoice: 'Search by saying a name',
    searchPlaceholder: 'Search name',
    visits: 'visits',
    noAlerts: 'No alerts. All is well.',
    sent: 'Sent to ANM',
    pending: 'Waiting to sync',
    maybe: 'possible',
    month: 'This month',
    totalVisits: 'Total visits',
    highRisk: 'High-risk',
    incentive: 'Estimated incentive',
    incentiveNote: '₹300 per antenatal visit, ₹250 per immunization',
    download: 'Download CSV',
    readSummary: 'Read summary aloud',
    summarySpeech: (n, r, inc) => `${n} visits this month. ${r} high-risk cases. Estimated incentive ${inc} rupees.`,
    micDenied: 'Microphone permission denied',
    micSteps: ['Tap the lock 🔒 icon at the top', 'Set "Microphone" to "Allow"', 'Reload the page'],
    noSpeech: 'Voice recognition is not available in this browser. Use Chrome, or type.',
    settings: 'Settings',
    apiKey: 'Claude API key (optional)',
    aiMode: (on) => (on ? 'Understanding: Claude' : 'Understanding: rule-based (works offline)'),
    mute: 'Mute voice',
    simOffline: 'Offline mode (demo)',
    reset: 'Reset demo data',
    close: 'Close',
    ok: 'OK',
    fields: {
      village: 'Village', visit_type: 'Visit', pregnancy_month: 'Month', bp: 'BP', weight_kg: 'Weight', temperature_f: 'Temp',
      symptoms: 'Symptoms', medicines_status: 'Medicines', next_action: 'Next step', follow_up_date: 'Next visit',
    },
    vt: { antenatal: 'Antenatal', postnatal: 'Postnatal', newborn: 'Newborn', immunization: 'Immunization', tb_followup: 'TB follow-up', general: 'General' },
    bpWord: 'BP', monthWord: 'months', tempWord: 'Temperature', weightWord: 'Weight',
  },
};

export const SPEECH_LANG = { hi: 'hi-IN', en: 'en-IN' };

export const SAMPLES = {
  hi: [
    'सुनीता देवी, रामपुर, सात महीने प्रेग्नेंट, BP एक सौ पचास बाय सौ, आयरन की गोली नहीं ले रही, ANM को बुलाना है',
    'पूजा कुमारी का नवजात बच्चा, पाँच दिन का, दूध नहीं पी रहा, बुखार 101 डिग्री',
    'रमेश यादव, सीतापुर, TB की दवाई ले रहे हैं, खांसी कम है, दो हफ्ते बाद दोबारा आना है',
  ],
  en: [
    'Sunita Devi, Rampur, seven months pregnant, BP one-fifty by hundred, not taking iron tablets, call the ANM',
    "Pooja Kumari's newborn, 5 days old, not feeding, fever 101 degree",
    'Ramesh Yadav, Sitapur, taking TB medicine, cough is less, visit again after 2 weeks',
  ],
};

export function fmtDate(iso, lang) {
  return new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });
}
export function fmtTime(iso, lang) {
  return new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

const dangerSpeech = (rec, lang) => rec.danger_signs.filter((d) => d.code !== 'high_bp').map((d) => d[lang]);

/** What the app says back after understanding a visit. */
export function readback(rec, lang) {
  const t = T[lang];
  const parts = [];
  parts.push(rec.village ? `${rec.patient_name}, ${rec.village}` : rec.patient_name);
  if (rec.visit_type && !(rec.visit_type === 'antenatal' && rec.pregnancy_month)) parts.push(t.vt[rec.visit_type]);
  if (rec.pregnancy_month) parts.push(lang === 'hi' ? `${rec.pregnancy_month} महीने` : `${rec.pregnancy_month} months pregnant`);
  if (rec.bp_systolic) {
    const high = rec.danger_signs.some((d) => d.code === 'high_bp');
    const bp = rec.bp_diastolic ? `${rec.bp_systolic} by ${rec.bp_diastolic}` : `${rec.bp_systolic}`;
    parts.push(`BP ${bp}${high ? (lang === 'hi' ? ', यह ज़्यादा है' : ', this is high') : ''}`);
  }
  if (rec.temperature_f) parts.push(`${t.tempWord} ${rec.temperature_f} ${lang === 'hi' ? 'डिग्री' : 'degrees'}`);
  if (rec.weight_kg) parts.push(`${t.weightWord} ${rec.weight_kg} ${lang === 'hi' ? 'किलो' : 'kilo'}`);
  const COVERED = { not_feeding: 'newborn_not_feeding', fever: 'newborn_fever', headache: 'headache', severe_headache: 'severe_headache', swelling: 'swelling', bleeding: 'bleeding', blurred_vision: 'blurred_vision', convulsions: 'convulsions', breathless: 'breathing' };
  const sym = rec.symptoms.filter((s) => !(COVERED[s] && rec.danger_signs.some((d) => d.code.startsWith(COVERED[s]))));
  if (sym.length) parts.push(sym.map((s) => symptomLabel(s, lang)).join(', '));
  parts.push(...dangerSpeech(rec, lang));
  if (rec.medicines_status) parts.push(rec.medicines_status);
  if (rec.next_action) parts.push(rec.next_action);
  const sep = lang === 'hi' ? '। ' : '. ';
  return parts.filter(Boolean).join(sep) + sep + t.isCorrect;
}

/** Read back only the fields that changed. */
export function readbackChanged(changed, rec, lang) {
  const t = T[lang];
  const parts = [];
  if (changed.bp_systolic || changed.bp_diastolic) parts.push(`BP ${rec.bp_systolic}${rec.bp_diastolic ? ` by ${rec.bp_diastolic}` : ''}`);
  if (changed.pregnancy_month) parts.push(`${rec.pregnancy_month} ${t.monthWord}`);
  if (changed.weight_kg) parts.push(`${t.weightWord} ${rec.weight_kg}`);
  if (changed.temperature_f) parts.push(`${t.tempWord} ${rec.temperature_f}`);
  if (changed.patient_name) parts.push(rec.patient_name);
  if (changed.village) parts.push(rec.village);
  if (changed.visit_type) parts.push(t.vt[rec.visit_type]);
  if (changed.medicines_status) parts.push(rec.medicines_status);
  if (changed.next_action) parts.push(rec.next_action);
  if (changed.follow_up_date) parts.push(`${t.fields.follow_up_date} ${fmtDate(rec.follow_up_date, lang)}`);
  if (changed.symptoms) parts.push(changed.symptoms.map((s) => symptomLabel(s, lang)).join(', '));
  return parts.join(lang === 'hi' ? '। ' : '. ');
}
