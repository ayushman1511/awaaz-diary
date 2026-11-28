import { useEffect, useRef, useState } from 'react';
import { T, SPEECH_LANG, SAMPLES, readback, readbackChanged } from '../i18n.js';
import { parseVisit, parseCorrection, yesNo, VISIT_TYPES } from '../lib/parser.js';
import { applyDangerRules, implausible } from '../lib/danger.js';
import { wordsToDigits } from '../lib/numbers.js';
import { getApiKey } from '../lib/apikey.js';
import { saveVisit } from '../lib/db.js';
import { listen, speak, stopSpeaking, canListen } from '../lib/speech.js';
import { MicIcon, RecordCard, VisitRow, DangerChip, visitIcon } from './ui.jsx';

class Cancelled extends Error {}

export default function Record({ lang, online, patients, visits, onSaved, onOpenPatient }) {
  const t = T[lang];
  const [phase, setPhase] = useState('idle'); // idle | listening | understanding | question | readback | saved
  const [interim, setInterim] = useState('');
  const [transcript, setTranscript] = useState('');
  const [rec, setRec] = useState(null);
  const [changed, setChanged] = useState([]);
  const [question, setQuestion] = useState(null); // { text, kind: 'yesno'|'type'|'open'|'readback' }
  const [hearing, setHearing] = useState(false); // mic open while waiting for an answer
  const [showType, setShowType] = useState(!canListen);
  const [micDenied, setMicDenied] = useState(false);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState(null); // { alert, offline }
  const [engine, setEngine] = useState(null); // 'claude' | 'rules'

  const flowId = useRef(0);
  const failures = useRef(0);
  const answerRef = useRef(null);
  const listenRef = useRef(null);
  const ctx = useRef({});
  ctx.current = { lang, online, patients, t };

  useEffect(() => () => cancel(), []);

  const check = (id) => {
    if (id !== flowId.current) throw new Cancelled();
  };

  function cancel() {
    flowId.current++;
    answerRef.current = null;
    listenRef.current?.abort();
    stopSpeaking();
    setHearing(false);
  }

  function reset() {
    cancel();
    setPhase('idle');
    setRec(null);
    setQuestion(null);
    setInterim('');
    setTranscript('');
    setChanged([]);
    setResult(null);
  }

  async function listenOnce(opts) {
    const h = listen({ lang: SPEECH_LANG[ctx.current.lang], onInterim: setInterim, ...opts });
    listenRef.current = h;
    const r = await h.promise;
    listenRef.current = null;
    if (r.error === 'not-allowed' || r.error === 'service-not-allowed') {
      setMicDenied(true);
      setShowType(true);
    }
    return r;
  }

  /** Speak a question, then accept a spoken answer, a tap, or typed text. */
  async function ask(text, kind, id) {
    setQuestion({ text, kind });
    setPhase(kind === 'readback' ? 'readback' : 'question');
    setInterim('');
    return new Promise((resolve) => {
      // Taps work even while the question is still being spoken.
      answerRef.current = (a) => {
        answerRef.current = null;
        listenRef.current?.abort();
        stopSpeaking();
        setHearing(false);
        resolve(a);
      };
      (async () => {
        await speak(text, SPEECH_LANG[ctx.current.lang]);
        if (!canListen || !answerRef.current || id !== flowId.current) return;
        for (let i = 0; i < 2 && answerRef.current && id === flowId.current; i++) {
          setHearing(true);
          const r = await listenOnce({ silenceMs: 1800, startTimeoutMs: 7000 });
          setHearing(false);
          if (r.error === 'not-allowed' || r.error === 'service-not-allowed') return;
          if (r.transcript && answerRef.current) return answerRef.current({ text: r.transcript });
        }
        // nothing heard - buttons and the text box still work
      })();
    }).then((a) => {
      check(id);
      return a;
    });
  }

  async function extract(text) {
    const { online, patients } = ctx.current;
    if (online && getApiKey()) {
      try {
        const ac = new AbortController();
        const to = setTimeout(() => ac.abort(), 15000);
        const { extractWithClaude } = await import('../lib/llm.js'); // loaded only when needed
        const r = await extractWithClaude(text, patients, ac.signal);
        clearTimeout(to);
        setEngine('claude');
        return r;
      } catch (e) {
        console.warn('Claude extraction failed, using rules', e);
      }
    }
    setEngine('rules');
    return parseVisit(text, { patients });
  }

  async function startFromMic() {
    if (phase === 'listening') return listenRef.current?.stop();
    reset();
    const id = flowId.current;
    setPhase('listening');
    const r = await listenOnce({ silenceMs: 3000, startTimeoutMs: 8000 });
    if (id !== flowId.current) return;
    if (r.error === 'not-allowed' || r.error === 'service-not-allowed') return setPhase('idle');
    if (!r.transcript || r.confidence < 0.5) {
      failures.current++;
      setPhase('idle');
      if (failures.current >= 2) setShowType(true);
      await speak(t.notClear, SPEECH_LANG[lang]);
      return;
    }
    failures.current = 0;
    run(r.transcript, id);
  }

  function submitTyped(text) {
    const value = (text ?? typed).trim();
    if (!value) return;
    setTyped('');
    if (answerRef.current) return answerRef.current({ text: value });
    reset();
    run(value, flowId.current);
  }

  async function run(text, id) {
    try {
      await process(text, id);
    } catch (e) {
      if (!(e instanceof Cancelled)) {
        console.error(e);
        setPhase('idle');
      }
    }
  }

  async function process(text, id) {
    const { t, patients } = ctx.current;
    setTranscript(text);
    setPhase('understanding');
    let r = await extract(text);
    check(id);
    setRec(r);

    // 1. Values that are probably mishearings ("BP 1500")
    for (let i = 0; i < 2; i++) {
      const bad = implausible(r)[0];
      if (!bad) break;
      const label = bad.field.startsWith('bp') ? 'BP' : t.fields[bad.field] || bad.field;
      const a = await ask(t.implausible(label, bad.value), 'open', id);
      if (!a.text) break;
      let fix = parseCorrection(a.text, r, { patients });
      if (!Object.keys(fix).length) {
        const n = wordsToDigits(a.text).match(/\d+(\.\d+)?/);
        if (n) fix = { [bad.field]: parseFloat(n[0]) };
      }
      r = applyDangerRules({ ...r, ...fix });
      setRec(r);
    }
    for (const bad of implausible(r)) r = { ...r, [bad.field]: null };

    // 2. Required: who?
    if (!r.patient_name) {
      const a = await ask(t.askName, 'open', id);
      const p = parseVisit(a.text || '', { patients, partial: true });
      r = { ...r, patient_name: p._match ? p._match.spoken : p.patient_name || (a.text || '').trim(), _match: p._match, village: r.village || p.village };
      setRec(r);
    }

    // 3. Fuzzy name match against her register
    if (r._match) {
      const { patient, score } = r._match;
      if (score >= 0.85) {
        r = { ...r, patient_name: patient.name, village: r.village || patient.village, _match: { ...r._match, confirmed: true } };
      } else {
        const a = await ask(t.confirmPatient(patient.name, patient.village), 'yesno', id);
        if ((a.tap || yesNo(a.text)) === 'yes') r = { ...r, patient_name: patient.name, village: r.village || patient.village, _match: { ...r._match, confirmed: true } };
        else r = { ...r, _match: null };
      }
      setRec(r);
    }
    if (!r._match?.confirmed) {
      const a = await ask(t.newPatient(r.patient_name), 'yesno', id);
      if ((a.tap || yesNo(a.text)) === 'no') {
        const b = await ask(t.askName, 'open', id);
        if (b.text) r = { ...r, patient_name: b.text.trim().replace(/\b\w/g, (c) => c.toUpperCase()) };
      }
    }

    // 4. Required: visit type (fall back to what we know about the patient)
    if (!r.visit_type && r._match?.confirmed) {
      r.visit_type = { pregnant: 'antenatal', newborn: 'newborn', tb: 'tb_followup' }[r._match.patient.category] || null;
    }
    if (!r.visit_type) {
      const a = await ask(t.askType, 'type', id);
      r = { ...r, visit_type: a.tap || parseVisit(a.text || '', { partial: true }).visit_type || 'general' };
    }
    r = applyDangerRules({ ...r, missing_fields: [] });
    setRec(r);

    // 5. Read back and confirm / correct
    let say = readback(r, ctx.current.lang);
    if (r.danger_signs.some((d) => d.uncertain)) say = say.replace(t.isCorrect, `${t.maybeDanger} ${t.isCorrect}`);
    for (let round = 0; round < 6; round++) {
      const a = await ask(say, 'readback', id);
      if (a.tap === 'yes') break;
      if (a.text) {
        const fix = parseCorrection(a.text, r, { patients });
        if (Object.keys(fix).length) {
          r = applyDangerRules({ ...r, ...fix });
          setRec(r);
          setChanged(Object.keys(fix));
          say = `${readbackChanged(fix, r, ctx.current.lang)}${ctx.current.lang === 'hi' ? '।' : '.'} ${t.anythingElse}`;
          continue;
        }
        if (yesNo(a.text) === 'yes') break;
      }
      setChanged([]);
      say = t.whatChange;
    }

    // 6. Save
    const { alert } = await saveVisit(r, { online: ctx.current.online });
    check(id);
    onSaved();
    setQuestion(null);
    setResult({ alert, offline: !ctx.current.online });
    setPhase('saved');
    await speak(t.saved, SPEECH_LANG[ctx.current.lang]);
    if (alert) {
      const certain = alert.signs.some((s) => !s.uncertain);
      await speak(certain ? (ctx.current.online ? t.danger : t.dangerOffline) : t.maybeDanger, SPEECH_LANG[ctx.current.lang]);
    }
    check(id);
    setTimeout(() => id === flowId.current && reset(), alert ? 9000 : 4000);
  }

  const answer = (a) => answerRef.current?.(a);
  const recent = visits.slice(0, 3);

  return (
    <section className="flex flex-col gap-5 pb-4">
      {/* ---------- Idle / listening ---------- */}
      {(phase === 'idle' || phase === 'listening') && (
        <div className="flex flex-col items-center gap-4 pt-4">
          <p className="text-xl text-slate-700 text-center">{phase === 'listening' ? t.listening : t.greet}</p>
          <button
            onClick={startFromMic}
            disabled={!canListen || micDenied}
            aria-label={phase === 'listening' ? t.tapToStop : t.tapToSpeak}
            className={`relative w-[120px] h-[120px] rounded-full grid place-items-center text-white shadow-mic transition active:scale-95 disabled:opacity-40 ${phase === 'listening' ? 'bg-danger' : 'bg-teal-700'}`}
          >
            {phase === 'listening' && (
              <>
                <span className="absolute inset-0 rounded-full bg-danger/40 animate-ping" />
                <span className="absolute -inset-3 rounded-full border-4 border-danger/30 animate-pulse" />
              </>
            )}
            <MicIcon className="w-14 h-14 relative" />
          </button>
          <p className="text-slate-500">{phase === 'listening' ? t.tapToStop : t.tapToSpeak}</p>
          {phase === 'listening' && (
            <div className="w-full min-h-[96px] rounded-2xl bg-white shadow-card p-4 text-xl leading-relaxed" aria-live="polite">
              {interim || <span className="text-slate-400">…</span>}
            </div>
          )}
        </div>
      )}

      {/* ---------- Understanding ---------- */}
      {phase === 'understanding' && (
        <div className="flex flex-col items-center gap-4 pt-8">
          <div className="w-16 h-16 rounded-full border-[6px] border-teal-100 border-t-teal-700 animate-spin" />
          <p className="text-2xl font-semibold text-teal-800">{t.understanding}</p>
          <p className="rounded-2xl bg-white shadow-card p-4 text-lg text-slate-700 w-full">“{transcript}”</p>
        </div>
      )}

      {/* ---------- Clarifying question ---------- */}
      {phase === 'question' && question && (
        <div className="flex flex-col gap-4 pt-2">
          {rec && <RecordCard rec={rec} lang={lang} />}
          <div className="rounded-3xl border-4 border-saffron-500 bg-saffron-50 p-5">
            <p className="text-2xl font-bold text-slate-900" aria-live="assertive">
              {question.text}
            </p>
            <Hearing on={hearing} text={interim} lang={lang} />
          </div>
          {question.kind === 'yesno' && (
            <div className="grid grid-cols-2 gap-3">
              <button className="tap rounded-2xl bg-teal-700 text-white text-2xl font-bold" onClick={() => answer({ tap: 'yes' })}>
                {t.yes}
              </button>
              <button className="tap rounded-2xl bg-slate-200 text-slate-800 text-2xl font-bold" onClick={() => answer({ tap: 'no' })}>
                {t.no}
              </button>
            </div>
          )}
          {question.kind === 'type' && (
            <div className="grid grid-cols-2 gap-3">
              {VISIT_TYPES.map((vt) => (
                <button key={vt} className="tap rounded-2xl bg-white shadow-card text-lg font-semibold flex items-center gap-2 px-3" onClick={() => answer({ tap: vt })}>
                  <span className="text-2xl">{visitIcon(vt)}</span>
                  {t.vt[vt]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------- Read back ---------- */}
      {phase === 'readback' && rec && (
        <div className="flex flex-col gap-4 pt-2">
          <RecordCard rec={rec} lang={lang} changed={changed} />
          <div className="rounded-2xl bg-teal-50 p-4">
            <p className="text-lg text-teal-900">🔊 {question?.text}</p>
            <Hearing on={hearing} text={interim} lang={lang} />
          </div>
          <div className="grid grid-cols-[2fr_1fr] gap-3">
            <button className="tap rounded-2xl bg-green-600 text-white text-2xl font-bold" onClick={() => answer({ tap: 'yes' })}>
              ✓ {t.yesSave}
            </button>
            <button className="tap rounded-2xl bg-slate-200 text-slate-800 text-xl font-bold" onClick={() => answer({ tap: 'change' })}>
              ✎ {t.change}
            </button>
          </div>
          {engine && (
            <p className="text-center text-sm text-slate-400">{engine === 'claude' ? 'Claude' : lang === 'hi' ? 'ऑफ़लाइन समझ' : 'Offline parser'}</p>
          )}
        </div>
      )}

      {/* ---------- Saved ---------- */}
      {phase === 'saved' && result && (
        <div className="flex flex-col gap-4 pt-2">
          {result.alert && (
            <div role="alert" className="rounded-3xl bg-danger text-white p-5 shadow-card">
              <p className="text-2xl font-bold">⚠️ {result.alert.signs.some((s) => !s.uncertain) ? (result.offline ? t.dangerOffline : t.danger) : t.maybeDanger}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {result.alert.signs.map((s) => (
                  <span key={s.code} className="rounded-full bg-white/20 px-3 py-1">
                    {s[lang]}
                    {s.uncertain ? ` (${t.maybe})` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="rounded-3xl bg-green-50 border-2 border-green-600 p-6 flex flex-col items-center gap-2">
            <span className="text-6xl" aria-hidden="true">✅</span>
            <p className="text-3xl font-bold text-green-800">{t.saved}</p>
            <p className="text-lg text-slate-700">{rec?.patient_name}</p>
            {result.offline && <p className="text-saffron-700 font-semibold">📴 {t.offline}</p>}
          </div>
          <button className="tap rounded-2xl bg-teal-700 text-white text-xl font-bold" onClick={reset}>
            {t.ok}
          </button>
        </div>
      )}

      {/* ---------- Cancel while in a flow ---------- */}
      {['understanding', 'question', 'readback'].includes(phase) && (
        <button className="tap rounded-2xl text-slate-500 underline" onClick={reset}>
          {t.cancel}
        </button>
      )}

      {/* ---------- Mic problems / typing fallback ---------- */}
      {micDenied && (
        <div className="rounded-3xl bg-white shadow-card p-5">
          <p className="text-xl font-bold text-danger mb-3">🎙️🚫 {t.micDenied}</p>
          <ol className="flex flex-col gap-3">
            {t.micSteps.map((s, i) => (
              <li key={i} className="flex items-center gap-3 text-lg">
                <span className="w-10 h-10 shrink-0 rounded-full bg-teal-700 text-white grid place-items-center font-bold">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      )}
      {!canListen && <p className="rounded-2xl bg-saffron-50 p-4 text-lg">{t.noSpeech}</p>}

      {phase !== 'saved' && phase !== 'understanding' && (
        <div className="flex flex-col gap-3">
          {!showType ? (
            <button className="tap rounded-2xl text-teal-800 font-semibold underline" onClick={() => setShowType(true)}>
              ⌨️ {t.typeHere}
            </button>
          ) : (
            <>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitTyped();
                }}
              >
                <input
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={t.typePlaceholder}
                  aria-label={t.typeHere}
                  className="tap flex-1 min-w-0 rounded-2xl border-2 border-slate-300 px-4 text-lg focus:border-teal-700 outline-none"
                />
                <button className="tap rounded-2xl bg-teal-700 text-white px-5 font-bold">{t.send}</button>
              </form>
              {phase === 'idle' && (
                <>
                  <p className="text-slate-500">{t.samples}</p>
                  {SAMPLES[lang].map((s, i) => (
                    <button key={i} className="tap rounded-2xl bg-white shadow-card text-left px-4 py-3 text-base" onClick={() => submitTyped(s)}>
                      💬 {s}
                    </button>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ---------- Recent visits ---------- */}
      {phase === 'idle' && (
        <div className="flex flex-col gap-3">
          <h2 className="text-xl font-bold text-slate-800">{t.recent}</h2>
          {recent.length === 0 && <p className="text-slate-500">{t.noVisits}</p>}
          {recent.map((v) => (
            <VisitRow key={v.id} v={v} lang={lang} onClick={() => onOpenPatient(v.patient_id)} />
          ))}
        </div>
      )}
    </section>
  );
}

function Hearing({ on, text, lang }) {
  if (!on && !text) return null;
  return (
    <p className="mt-3 flex items-center gap-2 text-lg text-slate-700" aria-live="polite">
      {on && <span className="w-3 h-3 rounded-full bg-danger animate-pulse shrink-0" />}
      {text || (lang === 'hi' ? 'बोलिए…' : 'Speak…')}
    </p>
  );
}

export { DangerChip };
