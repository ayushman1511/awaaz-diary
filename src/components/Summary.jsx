import { T, SPEECH_LANG } from '../i18n.js';
import { speak } from '../lib/speech.js';
import { VISIT_TYPES, symptomLabel } from '../lib/parser.js';
import { visitIcon } from './ui.jsx';

const RATE = { antenatal: 300, immunization: 250 };

export default function Summary({ lang, visits }) {
  const t = T[lang];
  const now = new Date();
  const month = visits.filter((v) => {
    const d = new Date(v.created_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const byType = Object.fromEntries(VISIT_TYPES.map((vt) => [vt, month.filter((v) => v.visit_type === vt).length]));
  const risk = new Set(month.filter((v) => v.danger_signs?.length).map((v) => v.patient_id)).size;
  const incentive = byType.antenatal * RATE.antenatal + byType.immunization * RATE.immunization;
  const max = Math.max(1, ...Object.values(byType));
  const monthName = now.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', year: 'numeric' });

  function downloadCsv() {
    const cols = ['date', 'patient_name', 'village', 'visit_type', 'pregnancy_month', 'bp_systolic', 'bp_diastolic', 'weight_kg', 'temperature_f', 'symptoms', 'medicines_status', 'danger_signs', 'next_action', 'follow_up_date', 'synced', 'transcript'];
    const esc = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
    const rows = month.map((v) =>
      [
        v.created_at.slice(0, 10), v.patient_name, v.village, v.visit_type, v.pregnancy_month, v.bp_systolic, v.bp_diastolic, v.weight_kg, v.temperature_f,
        (v.symptoms || []).map((s) => symptomLabel(s, 'en')).join('; '), v.medicines_status, (v.danger_signs || []).map((d) => d.en + (d.uncertain ? ' (possible)' : '')).join('; '),
        v.next_action, v.follow_up_date, v.synced ? 'yes' : 'no', v.transcript,
      ].map(esc).join(','),
    );
    const blob = new Blob(['﻿' + [cols.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `awaaz-diary-${now.toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <section className="flex flex-col gap-4 pb-4">
      <h2 className="text-xl text-slate-600">
        {t.month} · {monthName}
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <Stat label={t.totalVisits} value={month.length} />
        <Stat label={t.highRisk} value={risk} danger />
      </div>
      <div className="rounded-3xl bg-saffron-50 border-2 border-saffron-500 p-5">
        <p className="text-slate-700 text-lg">{t.incentive}</p>
        <p className="text-5xl font-bold text-slate-900 my-1">₹{incentive.toLocaleString('en-IN')}</p>
        <p className="text-slate-600 text-base">{t.incentiveNote}</p>
      </div>
      <div className="rounded-3xl bg-white shadow-card p-5 flex flex-col gap-3">
        {VISIT_TYPES.map((vt) => (
          <div key={vt} className="flex items-center gap-3">
            <span className="text-2xl w-8">{visitIcon(vt)}</span>
            <span className="w-32 shrink-0">{t.vt[vt]}</span>
            <span className="flex-1 h-4 rounded-full bg-slate-100 overflow-hidden">
              <span className="block h-full bg-teal-700 rounded-full" style={{ width: `${(byType[vt] / max) * 100}%` }} />
            </span>
            <span className="w-8 text-right font-bold">{byType[vt]}</span>
          </div>
        ))}
      </div>
      <button className="tap rounded-2xl bg-teal-700 text-white text-xl font-bold" onClick={() => speak(t.summarySpeech(month.length, risk, incentive), SPEECH_LANG[lang])}>
        🔊 {t.readSummary}
      </button>
      <button className="tap rounded-2xl bg-white border-2 border-teal-700 text-teal-800 text-xl font-bold" onClick={downloadCsv}>
        ⬇️ {t.download}
      </button>
    </section>
  );
}

function Stat({ label, value, danger }) {
  return (
    <div className={`rounded-3xl p-5 shadow-card ${danger ? 'bg-red-50' : 'bg-white'}`}>
      <p className="text-slate-600">{label}</p>
      <p className={`text-5xl font-bold ${danger ? 'text-danger' : 'text-teal-800'}`}>{value}</p>
    </div>
  );
}
