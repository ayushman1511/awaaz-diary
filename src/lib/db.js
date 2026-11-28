import { openDB } from 'idb';
import { applyDangerRules } from './danger.js';

const dbp = openDB('awaaz-diary', 1, {
  upgrade(db) {
    db.createObjectStore('patients', { keyPath: 'id' });
    const v = db.createObjectStore('visits', { keyPath: 'id' });
    v.createIndex('patient_id', 'patient_id');
    db.createObjectStore('alerts', { keyPath: 'id' });
  },
});

const uid = () => Math.random().toString(36).slice(2, 10);
export const categoryFor = (visitType, prev) =>
  ({ antenatal: 'pregnant', postnatal: 'pregnant', newborn: 'newborn', immunization: 'newborn', tb_followup: 'tb' })[visitType] || prev || 'other';

let seeding = null;
export const seedIfEmpty = () => (seeding ??= seed());
async function seed() {
  const db = await dbp;
  if ((await db.count('patients')) > 0) return;
  const now = new Date();
  const daysAgo = (d, h = 11) => {
    const x = new Date(now);
    x.setDate(x.getDate() - d);
    x.setHours(h, 0, 0, 0);
    return x.toISOString();
  };
  const patients = [
    { id: 'p1', name: 'Sunita Devi', village: 'Rampur', category: 'pregnant' },
    { id: 'p2', name: 'Geeta Devi', village: 'Rampur', category: 'pregnant' },
    { id: 'p3', name: 'Pooja Kumari', village: 'Chandpur', category: 'newborn' },
    { id: 'p4', name: 'Ramesh Yadav', village: 'Sitapur', category: 'tb' },
    { id: 'p5', name: 'Meena Devi', village: 'Rampur', category: 'newborn' },
    { id: 'p6', name: 'Rekha Kumari', village: 'Madhopur', category: 'pregnant' },
    { id: 'p7', name: 'Shanti Devi', village: 'Rampur', category: 'other' },
  ];
  const base = { symptoms: [], danger_signs: [], medicines_status: null, next_action: null, follow_up_date: null, weight_kg: null, temperature_f: null, pregnancy_month: null, bp_systolic: null, bp_diastolic: null, missing_fields: [] };
  const visits = [
    { patient_id: 'p1', created_at: daysAgo(20), visit_type: 'antenatal', pregnancy_month: 6, bp_systolic: 130, bp_diastolic: 84, medicines_status: 'आयरन की गोली ले रही है', transcript: 'Sunita Devi chhe mahine pregnant BP 130 by 84' },
    { patient_id: 'p2', created_at: daysAgo(6), visit_type: 'antenatal', pregnancy_month: 4, bp_systolic: 110, bp_diastolic: 70, weight_kg: 52, transcript: 'Geeta Devi chaar mahine, BP 110 by 70, vajan 52 kilo' },
    { patient_id: 'p3', created_at: daysAgo(4), visit_type: 'newborn', temperature_f: 98.6, transcript: 'Pooja ka bachcha 10 din ka, theek hai, doodh pee raha hai' },
    { patient_id: 'p4', created_at: daysAgo(3), visit_type: 'tb_followup', medicines_status: 'TB की दवाई ले रहे हैं', transcript: 'Ramesh Yadav TB dawai le rahe hain' },
    { patient_id: 'p5', created_at: daysAgo(2), visit_type: 'immunization', next_action: 'टीका लगवाना है', transcript: 'Meena ke bachche ko pentavalent teeka laga' },
    { patient_id: 'p6', created_at: daysAgo(1), visit_type: 'antenatal', pregnancy_month: 8, symptoms: ['swelling'], transcript: 'Rekha aath mahine, pairon mein sujan' },
  ];
  const tx = db.transaction(['patients', 'visits', 'alerts'], 'readwrite');
  for (const p of patients) tx.objectStore('patients').put(p);
  for (const v of visits) {
    const p = patients.find((x) => x.id === v.patient_id);
    const rec = applyDangerRules({ ...base, ...v, id: uid(), patient_name: p.name, village: p.village, synced: true });
    tx.objectStore('visits').put(rec);
    if (rec.danger_signs.length)
      tx.objectStore('alerts').put({ id: uid(), visit_id: rec.id, patient_id: p.id, patient_name: p.name, village: p.village, signs: rec.danger_signs, created_at: rec.created_at, sent: true });
  }
  await tx.done;
}

export const listPatients = async () => (await dbp).getAll('patients');
export const listVisits = async () => (await (await dbp).getAll('visits')).sort((a, b) => b.created_at.localeCompare(a.created_at));
export const listAlerts = async () => (await (await dbp).getAll('alerts')).sort((a, b) => b.created_at.localeCompare(a.created_at));

/** Save a confirmed visit; creates the patient if new. Returns {visit, alert} */
export async function saveVisit(rec, { online }) {
  const db = await dbp;
  let patient = rec._match?.confirmed ? rec._match.patient : null;
  if (!patient) {
    patient = { id: uid(), name: rec.patient_name, village: rec.village || 'Rampur', category: categoryFor(rec.visit_type) };
  }
  patient = { ...patient, category: categoryFor(rec.visit_type, patient.category), village: rec.village || patient.village };
  const { _match, ...clean } = rec;
  const visit = {
    ...clean,
    id: uid(),
    patient_id: patient.id,
    patient_name: patient.name,
    village: patient.village,
    created_at: new Date().toISOString(),
    synced: online,
  };
  let alert = null;
  const tx = db.transaction(['patients', 'visits', 'alerts'], 'readwrite');
  tx.objectStore('patients').put(patient);
  tx.objectStore('visits').put(visit);
  if (visit.danger_signs.length) {
    alert = { id: uid(), visit_id: visit.id, patient_id: patient.id, patient_name: patient.name, village: patient.village, signs: visit.danger_signs, created_at: visit.created_at, sent: online };
    tx.objectStore('alerts').put(alert);
  }
  await tx.done;
  return { visit, alert };
}

/** Pretend-sync: mark queued visits/alerts as sent once back online. */
export async function syncPending() {
  const db = await dbp;
  let n = 0;
  for (const v of await db.getAll('visits')) if (!v.synced) { await db.put('visits', { ...v, synced: true }); n++; }
  for (const a of await db.getAll('alerts')) if (!a.sent) await db.put('alerts', { ...a, sent: true });
  return n;
}

export async function resetDemo() {
  const db = await dbp;
  await Promise.all(['patients', 'visits', 'alerts'].map((s) => db.clear(s)));
  seeding = null;
  await seedIfEmpty();
}
