# आवाज़ डायरी · Awaaz Diary

**Live demo:** https://awaaz-diary.vercel.app. Open it in Chrome and allow the mic.

**A voice-first visit register for ASHA workers.** After a household visit, the ASHA presses one button and speaks the way she would report to her supervisor:

> "सुनीता देवी, रामपुर, सात महीने प्रेग्नेंट, BP एक सौ पचास बाय सौ, आयरन की गोली नहीं ले रही, ANM को बुलाना है।"

The app turns this into a structured health record, reads it back in Hindi, and accepts a spoken "हाँ" or a spoken fix ("BP एक सौ चालीस बाय नब्बे"). It saves the visit offline and raises a red alert for the ANM when there's a danger sign.

Built for the *India Runs on Voice* hackathon (Scaler × Wispr Flow), Healthcare track.

## Powered by Sarvam AI

Awaaz Diary's full voice loop runs on [Sarvam AI](https://www.sarvam.ai), India's models for Indian languages:

| Step | Sarvam model | What it does |
|---|---|---|
| Hearing her | **Saaras v4** (speech to text) | Turns her Hindi, Hinglish or English note into text, with key terms like ASHA, ANM, BP and IFA spelt consistently |
| Understanding | **Sarvam-105B** | Fills the structured visit record. Our own rule parser runs alongside it, and its numbers and danger-sign rules always win |
| Speaking back | **Bulbul v4** (text to speech) | Reads the record and questions back to her in a natural Hindi voice |

> **🔑 Awaaz Diary needs a Sarvam AI API key for the full voice experience.**
> Get one at [dashboard.sarvam.ai](https://dashboard.sarvam.ai) and set it as `SARVAM_API_KEY`=" sk_tgzboc3o_UFNnSVCBpIvF03KCjUIi9Fbq " (see [Run it](#run-it)).
> The key stays on the server: the browser only talks to this app's `/api/*` routes and never sees it.
>
> **Without a key the app still starts and works**: it falls back to Chrome's built-in speech recognition and voice, and the offline rule parser fills the record. `/api/health` reports `{"sarvam": false}` in that mode.

## The voice flow

| Step | What she does | What the app does |
|---|---|---|
| 1. Home | Opens the app | Says "विज़िट के बारे में बताइए। माइक दबाइए।" and shows a 120 px mic |
| 2. Speak | Taps the mic and talks (Hindi, Hinglish or English) | Shows a live transcript and stops after 3 s of silence |
| 3. Understand | — | "समझ रहे हैं…": Sarvam extraction checked by the rule parser, or the rule parser alone offline |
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

### 1. Set your Sarvam AI key (recommended)

```bash
cp .env.example .env
# then edit .env:  SARVAM_API_KEY=<your key from dashboard.sarvam.ai>
```

You can skip this step: the app starts without a `.env` file and runs on Chrome's speech recognition and the offline parser.

### 2a. With Docker (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome and allow the mic. Docker Compose reads `SARVAM_API_KEY` from `.env` (or from your shell) and passes it to the server. To check whether Sarvam is on, open http://localhost:3000/api/health.

### 2b. Without Docker

```bash
npm install
npm run dev      # http://localhost:5173 — serves the app and the /api routes, reads .env
npm test         # 21 tests: Hindi/Hinglish/English, numbers, negation, corrections, danger rules
```

For a production-style run: `npm run build && npm start` (port 3000).

Use **Chrome** on desktop or Android. Mic recording for Saaras works in any modern browser, but the keyless fallback needs Chrome's speech recognition.

**Claude extraction (optional, browser-only):** if Sarvam is not configured, you can open ⚙️ Settings and paste an Anthropic API key. It is stored only in the browser's localStorage and is used for extraction (`claude-opus-5-5`, strict JSON schema). Settings also has an **Offline mode** switch for demos.

### Deploying

On Vercel the `api/` folder deploys as serverless functions. Add `SARVAM_API_KEY` as a Production environment variable in the Vercel project.

## How it's built

```
src/lib/numbers.js    Hindi/English/Devanagari number words → digits
src/lib/translit.js   Devanagari → Roman + phonetic key (for cross-script matching)
src/lib/fuzzy.js      patient name matching (Levenshtein + phonetic)
src/lib/parser.js     offline rule-based extractor, yes/no detection, spoken corrections
src/lib/danger.js     danger-sign rules + implausible-value checks (run on every record)
src/lib/llm.js        Claude structured extraction (optional, lazy-loaded)
src/lib/cloud.js      browser client for the /api routes (Sarvam)
api/                  stt.js (Saaras v4), tts.js (Bulbul v4), extract.js (Sarvam-105B), health.js
server/sarvam.js      server-only Sarvam client; the API key never reaches the browser
server/index.js       Node server for Docker / npm start: serves dist/ and api/ on one port
src/lib/speech.js     mic recording + voice detection for Saaras, Bulbul playback; Chrome SpeechRecognition / speechSynthesis fallback
src/lib/db.js         IndexedDB: patients, visits, alerts; seeded demo register for "Kavita, ASHA – Rampur"
src/components/       Record (voice state machine), Patients, Alerts, Summary
```

It uses React 19, Vite and Tailwind on the front end and a thin Node API (Vercel functions, or `server/index.js` in Docker) that holds the Sarvam key. There is no login.

## Off campus code - V45XSG

## Limits (honest)

- Saaras and Bulbul need network. Offline, the app uses Chrome's speech recognition where the phone supports it, otherwise typing and samples; the rule parser and saving work fully offline. A production version would add an on-device ASR model.
- "Sync" and "alert sent to ANM" are simulated. Production would push to the ANM's phone by SMS or WhatsApp and export to RCH/ANMOL.
- Hindi ASR on field audio still has real error rates, which is why every record is read back before it is saved.
