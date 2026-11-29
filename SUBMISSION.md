# Round 2 submission kit: Awaaz Diary

Form choice: **"An extension of my Round 1 idea"**. Awaaz Diary was the R1 idea, and keeping it keeps the story consistent with the R1 score, which is 10% of the final.

---

## 0. Why Awaaz Diary (idea scoring)

Scored 1–10 against the published rubric (voice-first 30%, India relevance 25%, working product 25%, originality 20%). The research verified the healthcare evidence but found nothing usable on the non-health ideas, so those scores are judgment calls.

| Idea | Voice-first | India | Working in 3 days | Originality | **Weighted** |
|---|---|---|---|---|---|
| **Awaaz Diary**: ASHA speaks the visit, gets a structured record and danger alerts | 9 | 10 | 9 | 7 | **8.85** |
| Kirana voice udhaar khata | 8 | 9 | 9 | 4 (site's own example; Khatabook exists) | 7.70 |
| MGNREGA worker voice check (wages, attendance, job card) | 8 | 9 | 6 (no data access) | 7 | 7.55 |
| Voice scheme-eligibility helper | 8 | 9 | 7 | 5 (Jugalbandi-style bots exist) | 7.40 |
| Voice grievance filing | 8 | 9 | 7 | 4 (site's own example) | 7.20 |
| Spoken quizzes in mother tongue | 7 | 8 | 8 | 4 (site's own example) | 6.90 |
| Hands-free medicine reminders for elders | 7 | 7 | 8 | 4 | 6.65 |

Awaaz Diary wins for four reasons. Voice is necessary here, not decorative: her hands and eyes are busy at the door. The record ties to her pay. Danger-sign alerts are a clear safety story. Nearby tools (ASHABot Q&A, FormBharo, Mobile Academy IVR, clinic scribes) don't do *worker-spoken visit documentation*.

---

## 1. Pain point being solved (paste into the form)

India's roughly 10 lakh ASHA workers, mostly women with 8th–10th grade schooling, are the health system's link to rural homes. In a day an ASHA visits pregnant women, newborns, children due for vaccines and TB patients. Then she has to write all of it into paper registers or government apps. Those apps use English medical terms and long forms, and they hang on slow networks.

Studies of Indian frontline workers report double entry (paper and app), problems with English terminology and repeated typing of names and dates. In comparable low- and middle-income health facilities, recording takes about a third of consultation time. So she fills the register at night from memory. Entries go missing or arrive incomplete, and since her incentives depend on recorded visits, a missed entry can mean missed pay.

Worse, a danger sign she noticed, such as BP 150/100 at seven months or a newborn who won't feed, can sit in a register until the monthly meeting.

At the door, her hands hold the BP cuff, the bag and the baby, and her eyes are on the patient. She already reports to her ANM and to families out loud, in Bhojpuri, Awadhi or Hinglish. Typing is the wrong interface for her job. Speaking is the right one.

## 2. Impact in real-world India (paste into the form)

**Who:** about 10 lakh ASHAs, starting with the roughly 2.5 lakh in UP and Bihar. Each serves about 1,000 people, so the pregnant women, newborns and TB patients in crores of households benefit downstream. ANMs and block officers get cleaner data sooner.

**What changes at scale:**
- **Time:** a 20-second spoken note at the door replaces evening paperwork. If documentation falls from about 2 hours a day to about 30 minutes, she gets back around 10 hours a week.
- **Pay:** visits are recorded when they happen, completely, so fewer incentive claims are lost. The Summary screen shows her estimated incentive, a figure she can check.
- **Faster help:** high BP in pregnancy, bleeding, convulsions or a newborn not feeding reach the ANM as an alert within minutes. Today they wait for the monthly meeting.
- **Dignity and inclusion:** she works in her own dialect, and the app speaks back to her. She doesn't need to read English or type.

**How we'd know:** an 8-week pilot with about 50 ASHAs in one UP or Bihar block, against a comparison block. We'd measure documentation time per day, record completeness against supervisor spot-checks, field accuracy against human listeners (target above 90% on name, visit type and vitals), time from danger sign to ANM contact, incentive claims approved, and week-8 weekly use.

**Main risk:** a speech error quietly writing a wrong value, for example "150" heard as "115". The design reduces this. Every record is read back before saving, impossible values are questioned, uncertain danger signs are flagged rather than dropped, and the deterministic safety rules run on top of the LLM. To scale, it has to export to RCH/ANMOL so she never enters data twice.

## 3. 3-minute screen recording: shot list

Record in **Chrome** with the mic on and the volume up so the spoken replies are audible. A phone, or Chrome DevTools mobile view (375×812), both work. Before you start, use ⚙️ → "डेमो डेटा रीसेट". Use wired earphones, or keep the laptop speaker volume moderate: the mic can pick up the app's own voice and transcribe it as your answer. Record the screen audio separately if you can.

| Time | Show | Say / do |
|---|---|---|
| 0:00–0:15 | Splash → "शुरू करें" | App says "विज़िट के बारे में बताइए। माइक दबाइए।" One line of voice-over on the problem |
| 0:15–0:55 | Tap mic | Say: *"सुनीता देवी, रामपुर, सात महीने प्रेग्नेंट, BP एक सौ पचास बाय सौ, आयरन की गोली नहीं ले रही, ANM को बुलाना है"*. Show the live transcript, "समझ रहे हैं…", the record card, and the spoken read-back with "यह ज़्यादा है" |
| 0:55–1:20 | Correction by voice | Say *"BP एक सौ चालीस बाय नब्बे"*. Only the BP row flashes and only the BP is read back. Then say *"हाँ"* |
| 1:20–1:35 | Save | "सेव हो गया" + red banner + "खतरे का संकेत। ANM को अलर्ट भेजा गया।" |
| 1:35–2:05 | Misheard name + bad value | Say *"सुमिता, BP पंद्रह सौ बाय सौ, सिर दर्द है"*. The app says "BP 1500 सही नहीं लगता". Answer *"एक सौ बीस बाय अस्सी"*. Then it asks "क्या आप रामपुर की Sunita Devi…?" Say *"हाँ"*. The read-back includes "शायद खतरा है, ANM देख लेंगी" |
| 2:05–2:25 | Newborn in English (tap EN) | *"Pooja Kumari's newborn, 5 days old, not feeding, fever 101 degree"*. Two danger signs appear. Say *"yes"* |
| 2:25–2:40 | Offline | ⚙️ → Offline mode → record one visit → "ऑफ़लाइन – बाद में सिंक होगा". Turn it off and the "synced" toast appears |
| 2:40–3:00 | Tabs | Alerts (badge, 🔊 read alert), Patients (say a name in voice search, open the timeline), Summary (₹ incentive, 🔊 "सारांश सुनाइए", CSV) |

## 4. GitHub link

https://github.com/ayushman1511/awaaz-diary

Live demo (put it in the README and the video description too): https://awaaz-diary.vercel.app

## 5. How you used Wispr Flow to build :

> I built Awaaz Diary mostly by voice with Wispr Flow. I dictated the product spec, the voice flow, the failure cases ("Sunitha/Suneeta → Sunita Devi", "BP 1500 sahi nahi lagta") and the danger-sign rules straight into my AI coding assistant, mixing Hindi and English the way I'd explain it to a colleague. Flow handled the Hinglish without my switching keyboards. I also dictated the Hindi UI strings and test sentences, which let me write realistic Bhojpuri-accented Hinglish examples quickly. Building a voice product by voice kept me honest: if something was tiring to say to my own computer, it would be tiring for an ASHA too.

Only keep the parts that are true for you, and add specifics: roughly what share of prompts you dictated, and one prompt you're proud of.
