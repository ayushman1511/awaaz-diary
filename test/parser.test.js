import { describe, it, expect } from 'vitest';
import { parseVisit, parseCorrection, yesNo } from '../src/lib/parser.js';
import { implausible } from '../src/lib/danger.js';
import { wordsToDigits } from '../src/lib/numbers.js';

const patients = [
  { id: 'p1', name: 'Sunita Devi', village: 'Rampur', category: 'pregnant' },
  { id: 'p2', name: 'Rekha Kumari', village: 'Rampur', category: 'other' },
  { id: 'p3', name: 'Ramesh Yadav', village: 'Sitapur', category: 'tb' },
];
const codes = (r) => r.danger_signs.map((d) => d.code);

describe('numbers', () => {
  it('hindi + english number words', () => {
    expect(wordsToDigits('ek sau pachaas by sau')).toBe('150 by 100');
    expect(wordsToDigits('one-fifty over ninety')).toBe('150 over 90');
    expect(wordsToDigits('एक सौ चालीस बाय नब्बे')).toBe('140 बाय 90');
  });
});

describe('parseVisit', () => {
  it('the spec example (roman hinglish)', () => {
    const r = parseVisit('Sunita Devi, Rampur, saat mahine pregnant, BP ek sau pachaas by sau, iron ki goli nahi le rahi, ANM ko bulana hai.', { patients });
    expect(r.patient_name).toBe('Sunita Devi');
    expect(r._match.patient.id).toBe('p1');
    expect(r.village).toBe('Rampur');
    expect(r.visit_type).toBe('antenatal');
    expect(r.pregnancy_month).toBe(7);
    expect([r.bp_systolic, r.bp_diastolic]).toEqual([150, 100]);
    expect(r.medicines_status).toMatch(/नहीं/);
    expect(r.next_action).toMatch(/ANM/);
    expect(codes(r)).toContain('high_bp');
    expect(r.missing_fields).toEqual([]);
  });

  it('devanagari as chrome hi-IN returns it', () => {
    const r = parseVisit('सुनीता देवी रामपुर सात महीने प्रेग्नेंट बीपी 150/100 आयरन की गोली नहीं ले रही एएनएम को बुलाना है', { patients });
    expect(r._match.patient.id).toBe('p1');
    expect(r.visit_type).toBe('antenatal');
    expect(r.pregnancy_month).toBe(7);
    expect([r.bp_systolic, r.bp_diastolic]).toEqual([150, 100]);
    expect(r.medicines_status).toMatch(/नहीं/);
    expect(r.next_action).toMatch(/ANM/);
  });

  it('misheard name asks to confirm', () => {
    const r = parseVisit('Suneeta, saat mahine pregnant, BP 120 by 80', { patients });
    expect(r._match.score).toBeGreaterThanOrEqual(0.6);
    expect(r._match.score).toBeLessThan(0.85);
  });

  it('newborn not feeding + fever', () => {
    const r = parseVisit('Pooja ka navjaat bachcha, 5 din ka, doodh nahi pee raha, bukhar 101 degree');
    expect(r.visit_type).toBe('newborn');
    expect(r.temperature_f).toBe(101);
    expect(codes(r)).toEqual(expect.arrayContaining(['newborn_not_feeding', 'newborn_fever']));
  });

  it('negated bleeding is not a danger sign', () => {
    const r = parseVisit('Geeta Devi 8 mahine pregnant khoon nahi aa raha BP 110/70', { patients });
    expect(codes(r)).not.toContain('bleeding');
  });

  it('uncertain headache is still flagged', () => {
    const r = parseVisit('Geeta 6 mahine pregnant sir dard hai');
    expect(r.danger_signs.find((d) => d.code === 'headache_maybe')?.uncertain).toBe(true);
  });

  it('severe headache + blurred vision', () => {
    const r = parseVisit('Kamla pregnant, bahut tez sir dard, aankh se dhundhla dikh raha');
    expect(codes(r)).toEqual(expect.arrayContaining(['severe_headache', 'blurred_vision']));
  });

  it('TB follow up', () => {
    const r = parseVisit('Ramesh Yadav Sitapur TB ki dawai nahi le rahe', { patients });
    expect(r.visit_type).toBe('tb_followup');
    expect(r.medicines_status).toMatch(/छूट/);
  });

  it('immunization in english', () => {
    const r = parseVisit('Visited Meena, her baby got the measles vaccine, weight 7.5 kg, next visit after 30 days');
    expect(r.patient_name).toBe('Meena');
    expect(r.visit_type).toBe('immunization');
    expect(r.weight_kg).toBe(7.5);
    expect(r.follow_up_date).toBeTruthy();
  });

  it('missing name', () => {
    const r = parseVisit('saat mahine pregnant BP 120 by 80');
    expect(r.missing_fields).toContain('patient_name');
  });

  it('implausible BP', () => {
    const r = parseVisit('Sunita BP 1500 by 100 pregnant', { patients });
    expect(implausible(r)[0]).toEqual({ field: 'bp_systolic', value: 1500 });
  });
});

describe('corrections & confirm', () => {
  it('only the corrected field changes', () => {
    const cur = parseVisit('Sunita Devi saat mahine pregnant BP 150 by 100', { patients });
    expect(parseCorrection('BP ek sau chaalis by nabbe', cur, { patients })).toEqual({ bp_systolic: 140, bp_diastolic: 90 });
  });
  it('yes / no', () => {
    expect(yesNo('haan sahi hai')).toBe('yes');
    expect(yesNo('हाँ')).toBe('yes');
    expect(yesNo('हां सही है')).toBe('yes');
    expect(yesNo('nahi badlo')).toBe('no');
    expect(yesNo('नहीं')).toBe('no');
  });
});

describe('english speech', () => {
  it('newborn not feeding with fever', () => {
    const r = parseVisit("Pooja Kumari's newborn, 5 days old, not feeding, fever 101 degree");
    expect(r.visit_type).toBe('newborn');
    expect(r.symptoms).toEqual(expect.arrayContaining(['not_feeding', 'fever']));
    expect(codes(r)).toEqual(expect.arrayContaining(['newborn_not_feeding', 'newborn_fever']));
  });
  it('pregnancy with severe headache, swelling and bleeding', () => {
    const r = parseVisit('Visited Anita, 8 months pregnant, severe headache, swelling in feet, some bleeding, refer to hospital next week');
    expect(r.patient_name).toBe('Anita');
    expect(r.symptoms).toEqual(expect.arrayContaining(['severe_headache', 'swelling', 'bleeding']));
    expect(r.next_action).toMatch(/PHC/);
    expect(r.follow_up_date).toBeTruthy();
  });
  it('vaccination + cough + TB words', () => {
    expect(parseVisit('Meena baby got vaccine today').visit_type).toBe('immunization');
    const tb = parseVisit('Ramesh tuberculosis patient, cough and weakness, missed medicine, not taking tablets');
    expect(tb.visit_type).toBe('tb_followup');
    expect(tb.symptoms).toEqual(expect.arrayContaining(['cough', 'weakness']));
  });
});

describe('severity words between symptom words', () => {
  it('सिर में तेज दर्द is a severe headache', () => {
    const r = parseVisit('सुनीता सात महीने प्रेग्नेंट सिर में तेज दर्द है');
    expect(r.symptoms).toContain('severe_headache');
    expect(codes(r)).toContain('severe_headache');
  });
});
