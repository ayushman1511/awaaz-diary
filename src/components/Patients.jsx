import { useMemo, useState } from 'react';
import { T, SPEECH_LANG, fmtTime } from '../i18n.js';
import { listen, canListen, speak } from '../lib/speech.js';
import { nameScore } from '../lib/fuzzy.js';
import { MicIcon, RecordCard } from './ui.jsx';

const ORDER = ['pregnant', 'newborn', 'tb', 'other'];
const ICON = { pregnant: '🤰', newborn: '👶', tb: '🫁', other: '🩺' };

export default function Patients({ lang, patients, visits, openId, setOpenId }) {
  const t = T[lang];
  const [q, setQ] = useState('');
  const [listening, setListening] = useState(false);

  const filtered = useMemo(() => {
    if (!q.trim()) return patients;
    return patients
      .map((p) => ({ p, s: Math.max(nameScore(q, p.name), p.name.toLowerCase().includes(q.toLowerCase()) ? 0.9 : 0) }))
      .filter((x) => x.s >= 0.55)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p);
  }, [q, patients]);

  async function voiceSearch() {
    setListening(true);
    const r = await listen({ lang: SPEECH_LANG[lang], silenceMs: 1500, startTimeoutMs: 6000, onInterim: setQ }).promise;
    if (r.transcript) setQ(r.transcript.replace(/[।.,]/g, ''));
    setListening(false);
    if (r.transcript) setQ(r.transcript.replace(/[।.]/g, ''));
  }

  const open = patients.find((p) => p.id === openId);
  if (open) {
    const pv = visits.filter((v) => v.patient_id === open.id);
    return (
      <section className="flex flex-col gap-4 pb-4">
        <button className="tap self-start rounded-2xl px-4 bg-white shadow-card font-semibold" onClick={() => setOpenId(null)}>
          ← {t.tabs.patients}
        </button>
        <header className="flex items-center gap-3">
          <span className="text-5xl">{ICON[open.category]}</span>
          <div>
            <h2 className="text-3xl font-bold">{open.name}</h2>
            <p className="text-slate-600 text-lg">
              {open.village} · {t.groups[open.category]} · {pv.length} {t.visits}
            </p>
          </div>
        </header>
        <ol className="relative border-l-4 border-teal-200 ml-3 flex flex-col gap-5">
          {pv.map((v) => (
            <li key={v.id} className="ml-5 relative">
              <span className={`absolute -left-[34px] top-2 w-5 h-5 rounded-full border-4 border-white ${v.danger_signs.length ? 'bg-danger' : 'bg-teal-700'}`} />
              <p className="text-slate-500 mb-1">
                {fmtTime(v.created_at, lang)}
                {!v.synced && ` · ⏳ ${t.pending}`}
              </p>
              <RecordCard rec={v} lang={lang} />
              {v.transcript && <p className="text-slate-500 italic mt-2 text-base">“{v.transcript}”</p>}
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4 pb-4">
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="tap flex-1 min-w-0 rounded-2xl border-2 border-slate-300 px-4 text-lg focus:border-teal-700 outline-none bg-white"
        />
        {canListen() && (
          <button onClick={voiceSearch} aria-label={t.searchByVoice} className={`tap w-14 rounded-2xl grid place-items-center text-white ${listening ? 'bg-danger animate-pulse' : 'bg-teal-700'}`}>
            <MicIcon className="w-7 h-7" />
          </button>
        )}
      </div>
      {ORDER.map((cat) => {
        const list = filtered.filter((p) => (p.category || 'other') === cat);
        if (!list.length) return null;
        return (
          <div key={cat} className="flex flex-col gap-2">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <span>{ICON[cat]}</span>
              {t.groups[cat]} <span className="text-slate-400 font-normal">({list.length})</span>
            </h2>
            {list.map((p) => {
              const pv = visits.filter((v) => v.patient_id === p.id);
              const risk = pv[0]?.danger_signs?.length > 0;
              return (
                <button key={p.id} onClick={() => setOpenId(p.id)} className="tap w-full flex items-center gap-3 rounded-2xl bg-white shadow-card px-4 py-3 text-left">
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold text-lg truncate">{p.name}</span>
                    <span className="block text-slate-500 text-base">
                      {p.village} · {pv.length} {t.visits}
                    </span>
                  </span>
                  {risk && <span className="text-danger text-2xl">⚠️</span>}
                  <span className="text-slate-400 text-2xl">›</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
