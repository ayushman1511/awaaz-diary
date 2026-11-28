import { T, fmtDate } from '../i18n.js';
import { symptomLabel } from '../lib/parser.js';

export function MicIcon({ className = 'w-12 h-12' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Z" />
      <path d="M18.5 11.5a.9.9 0 1 0-1.8 0 4.7 4.7 0 0 1-9.4 0 .9.9 0 1 0-1.8 0 6.5 6.5 0 0 0 5.6 6.43V20.5H8.6a.9.9 0 1 0 0 1.8h6.8a.9.9 0 1 0 0-1.8h-2.5v-2.57a6.5 6.5 0 0 0 5.6-6.43Z" />
    </svg>
  );
}

export function SpeakerButton({ onClick, label }) {
  return (
    <button onClick={onClick} aria-label={label} className="tap inline-flex items-center justify-center rounded-full bg-teal-50 text-teal-800 px-4 gap-2 font-semibold">
      <span aria-hidden="true">🔊</span>
      {label}
    </button>
  );
}

export function DangerChip({ sign, lang }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-base font-semibold ${sign.uncertain ? 'bg-red-50 text-danger border border-danger border-dashed' : 'bg-danger text-white'}`}>
      <span aria-hidden="true">⚠️</span>
      {sign[lang]}
      {sign.uncertain && !/शायद|possib|may /i.test(sign[lang]) && <span className="font-normal">({T[lang].maybe})</span>}
    </span>
  );
}

const ICON = { antenatal: '🤰', postnatal: '🤱', newborn: '👶', immunization: '💉', tb_followup: '🫁', general: '🩺' };
export const visitIcon = (vt) => ICON[vt] || '🩺';

function Row({ label, value, hl, danger }) {
  if (value == null || value === '' || (Array.isArray(value) && !value.length)) return null;
  return (
    <div className={`flex justify-between gap-3 py-2 border-b border-slate-100 last:border-0 ${hl ? 'bg-saffron-50 -mx-3 px-3 rounded-lg animate-flash' : ''}`}>
      <dt className="text-slate-500 shrink-0">{label}</dt>
      <dd className={`text-right font-semibold ${danger ? 'text-danger' : 'text-slate-900'}`}>{value}</dd>
    </div>
  );
}

/** The structured record the ASHA confirms. */
export function RecordCard({ rec, lang, changed = [] }) {
  const t = T[lang];
  const f = t.fields;
  const high = rec.danger_signs?.some((d) => d.code === 'high_bp');
  const bp = rec.bp_systolic ? `${rec.bp_systolic}${rec.bp_diastolic ? '/' + rec.bp_diastolic : ''}` : null;
  const has = (k) => changed.includes(k);
  return (
    <article className="rounded-3xl bg-white shadow-card p-5 text-left">
      <header className="flex items-center gap-3 mb-3">
        <span className="text-4xl" aria-hidden="true">{visitIcon(rec.visit_type)}</span>
        <div className="min-w-0">
          <h2 className={`text-2xl font-bold text-slate-900 truncate ${has('patient_name') ? 'animate-flash' : ''}`}>{rec.patient_name || '—'}</h2>
          <p className="text-slate-600">
            {rec.village || ''} {rec.visit_type ? `· ${t.vt[rec.visit_type]}` : ''}
          </p>
        </div>
      </header>
      {rec.danger_signs?.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {rec.danger_signs.map((d) => (
            <DangerChip key={d.code} sign={d} lang={lang} />
          ))}
        </div>
      )}
      <dl className="text-lg">
        <Row label={f.pregnancy_month} value={rec.pregnancy_month ? `${rec.pregnancy_month} ${t.monthWord}` : null} hl={has('pregnancy_month')} />
        <Row label={f.bp} value={bp} hl={has('bp_systolic') || has('bp_diastolic')} danger={high} />
        <Row label={f.weight_kg} value={rec.weight_kg ? `${rec.weight_kg} kg` : null} hl={has('weight_kg')} />
        <Row label={f.temperature_f} value={rec.temperature_f ? `${rec.temperature_f}°F` : null} hl={has('temperature_f')} danger={rec.temperature_f >= 100.4} />
        <Row label={f.symptoms} value={rec.symptoms?.map((s) => symptomLabel(s, lang)).join(', ')} hl={has('symptoms')} />
        <Row label={f.medicines_status} value={rec.medicines_status} hl={has('medicines_status')} />
        <Row label={f.next_action} value={rec.next_action} hl={has('next_action')} />
        <Row label={f.follow_up_date} value={rec.follow_up_date ? fmtDate(rec.follow_up_date, lang) : null} hl={has('follow_up_date')} />
      </dl>
    </article>
  );
}

export function VisitRow({ v, lang, onClick }) {
  const t = T[lang];
  return (
    <button onClick={onClick} className="tap w-full flex items-center gap-3 rounded-2xl bg-white shadow-card px-4 py-3 text-left">
      <span className="text-3xl" aria-hidden="true">{visitIcon(v.visit_type)}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold truncate">{v.patient_name}</span>
        <span className="block text-slate-500 text-base truncate">
          {t.vt[v.visit_type]} · {fmtDate(v.created_at, lang)}
          {v.bp_systolic ? ` · BP ${v.bp_systolic}/${v.bp_diastolic ?? ''}` : ''}
        </span>
      </span>
      {v.danger_signs?.length > 0 && <span className="text-danger text-2xl" aria-label="danger">⚠️</span>}
      {!v.synced && <span className="text-saffron-600 text-xl" title={t.pending}>⏳</span>}
    </button>
  );
}
