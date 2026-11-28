import { T, SPEECH_LANG, fmtTime } from '../i18n.js';
import { speak } from '../lib/speech.js';

export default function Alerts({ lang, alerts, onOpenPatient }) {
  const t = T[lang];
  if (!alerts.length) return <p className="text-xl text-center text-slate-600 pt-10">✅ {t.noAlerts}</p>;
  return (
    <section className="flex flex-col gap-3 pb-4">
      {alerts.map((a) => (
        <article key={a.id} className="rounded-3xl border-l-8 border-danger bg-red-50 p-4 shadow-card">
          <div className="flex items-start gap-3">
            <button onClick={() => onOpenPatient(a.patient_id)} className="flex-1 text-left min-h-[56px]">
              <h3 className="text-2xl font-bold text-danger">{a.patient_name}</h3>
              <p className="text-slate-600">
                {a.village} · {fmtTime(a.created_at, lang)}
              </p>
            </button>
            <button
              aria-label="speak"
              className="tap w-14 rounded-full bg-white text-2xl"
              onClick={() => speak(`${a.patient_name}. ${a.signs.map((s) => s[lang]).join('। ')}`, SPEECH_LANG[lang])}
            >
              🔊
            </button>
          </div>
          <ul className="mt-2 flex flex-col gap-1">
            {a.signs.map((s) => (
              <li key={s.code} className="text-lg font-semibold text-slate-900">
                ⚠️ {s[lang]} {s.uncertain && !/शायद|possib|may /i.test(s[lang]) && <span className="font-normal text-slate-600">({t.maybe})</span>}
              </li>
            ))}
          </ul>
          <p className={`mt-2 text-base font-semibold ${a.sent ? 'text-green-700' : 'text-saffron-700'}`}>{a.sent ? `✓ ${t.sent}` : `⏳ ${t.pending}`}</p>
        </article>
      ))}
    </section>
  );
}
