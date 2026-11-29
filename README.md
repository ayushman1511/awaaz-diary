# आवाज़ डायरी · Awaaz Diary

**Live demo:** https://awaaz-diary.vercel.app. Open it in Chrome and allow the mic.

**A voice-first visit register for ASHA workers.** After a household visit, the ASHA presses one button and speaks the way she would report to her supervisor:

> "सुनीता देवी, रामपुर, सात महीने प्रेग्नेंट, BP एक सौ पचास बाय सौ, आयरन की गोली नहीं ले रही, ANM को बुलाना है।"

The app turns this into a structured health record, reads it back in Hindi, and accepts a spoken "हाँ" or a spoken fix ("BP एक सौ चालीस बाय नब्बे"). It saves the visit offline and raises a red alert for the ANM when there's a danger sign.

Built for the *India Runs on Voice* hackathon (Scaler × Wispr Flow), Healthcare track.

## The voice flow

| Step | What she does | What the app does |
|---|---|---|
| 1. Home | Opens the app | Says "विज़िट के बारे में बताइए। माइक दबाइए।" and shows a 120 px mic |
| 2. Speak | Taps the mic and talks (Hindi, Hinglish or English) | Shows a live transcript and stops after 3 s of silence |
| 3. Understand | — | "समझ रहे हैं…": Claude extraction, or the offline rule parser |
| 4. Clarify (only if needed) | Answers by voice or a tap | Asks only for what's missing ("किस के घर गई थीं?"), confirms a misheard name ("क्या आप रामपुर की सुनीता देवी की बात कर रही हैं?"), and questions impossible values ("BP 1500 सही नहीं लगता") |
| 5. Read back | Says "हाँ" or just the correction | Reads the summary aloud. A correction updates that one field and reads only that field back |
| 6. Save | — | "सेव हो गया।" For a danger sign: red banner and "खतरे का संकेत। ANM को अलर्ट भेजा गया।" |

The whole loop works hands-free. The app speaks, then listens for the answer. Every voice step also has a big tap button and a type box as a fallback.

## What happens when things go wrong

- **Noise or silence:** if the transcript is empty or confidence is below 0.5, the app asks her to repeat. After 2 failures it shows a type box and 3 sample sentences.
- **Misheard names:** fuzzy matching across Devanagari and Roman spellings ("Suneeta", "Sunitha", "सुनीता" all match Sunita Devi). A score of 0.6–0.85 asks Haan/Nahi; below 0.6 it confirms a new patient.
- **Numbers in any form:** "ek sau pachaas", "one-fifty", "एक सौ पचास", "१५०", "saade saat kilo" all become digits.
- **Uncertain danger signs** are flagged with the label "शायद" ("possibly") and spoken as "शायद खतरा है, ANM देख लेंगी।" They are never dropped. The deterministic danger rules run on top of the LLM output, so the model cannot remove a flag.
- **Offline:** visits are saved in IndexedDB and the rule parser runs on the phone. Shows "ऑफ़लाइन – बाद में सिंक होगा", and queued alerts go out when the network returns.
- **Mic permission denied:** shows illustrated steps and the type box.

Danger rules: BP ≥140/90 in pregnancy, bleeding, severe headache, blurred vision, convulsions, newborn not feeding, newborn temperature ≥100.4°F. Headache, swelling or breathlessness in pregnancy are flagged as possible danger signs.

## Screens

- **Record:** mic, live transcript, last 3 visits
- **Patients:** grouped as Pregnant, Newborn, TB and Other, with voice search and a visit timeline per patient
- **Alerts:** red cards with a badge count and a 🔊 button that reads the alert aloud
- **Summary:** this month's visits by type, high-risk count, estimated incentive (₹300 per antenatal visit, ₹250 per immunization), a 🔊 read-aloud button and CSV download

Hindi is the default, with an English toggle. Colours are teal `#0F766E`, saffron `#F59E0B`, and red `#DC2626` for danger only. Tap targets are at least 56 px and the base font is 18 px.

## Run it

```bash
npm install
npm run dev      # open in Chrome; on a phone use Chrome for Android
npm test         # 17 parser tests: Hindi/Hinglish/English, numbers, negation, danger rules
```

Speech recognition uses the Web Speech API, so use **Chrome** on desktop or Android.

**Claude extraction (optional):** open ⚙️ Settings and paste an Anthropic API key. It is stored only in the browser's localStorage. With a key and network, extraction uses `claude-opus-5-5` with a strict JSON schema. Without one, or when offline, the built-in rule parser handles everything, so the demo always works. Settings also has an **Offline mode** switch for demos.

## How it's built

```
src/lib/numbers.js    Hindi/English/Devanagari number words → digits
src/lib/translit.js   Devanagari → Roman + phonetic key (for cross-script matching)
src/lib/fuzzy.js      patient name matching (Levenshtein + phonetic)
src/lib/parser.js     offline rule-based extractor, yes/no detection, spoken corrections
src/lib/danger.js     danger-sign rules + implausible-value checks (run on every record)
src/lib/llm.js        Claude structured extraction (lazy-loaded)
src/lib/speech.js     SpeechRecognition (hi-IN / en-IN, interim results, 3 s silence) + speechSynthesis
src/lib/db.js         IndexedDB: patients, visits, alerts; seeded demo register for "Kavita, ASHA – Rampur"
src/components/       Record (voice state machine), Patients, Alerts, Summary
```

It uses React 19, Vite and Tailwind. There is no backend and no login.

## Limits (honest)

- Chrome's speech recognition needs network on most phones. Offline, the app falls back to typing and samples. A production version would use an on-device or Bhashini/Sarvam ASR model.
- "Sync" and "alert sent to ANM" are simulated. Production would push to the ANM's phone by SMS or WhatsApp and export to RCH/ANMOL.
- Hindi ASR on field audio still has real error rates, which is why every record is read back before it is saved.
