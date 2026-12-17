import {
  FrequencyCode,
  Medicine,
  MedicineForm,
  MedicineTiming,
  PrescriptionItem,
} from '@/types/clinic';

/* ------------------------------------------------------------------ */
/* Clinic formulary (demo data)                                        */
/* ------------------------------------------------------------------ */

export const INITIAL_FORMULARY: Medicine[] = [
  {
    id: 'med-paracetamol-650',
    name: 'Paracetamol 650',
    generic: 'Paracetamol',
    form: 'Tablet',
    strength: '650 mg',
    category: 'Analgesic / Antipyretic',
    defaultRx: { dose: '1', frequency: 'TDS', timing: 'After food', durationDays: 3, instructions: 'Only if temperature above 38 °C' },
  },
  {
    id: 'med-paracetamol-syr',
    name: 'Paracetamol Suspension',
    generic: 'Paracetamol',
    form: 'Suspension',
    strength: '250 mg / 5 ml',
    category: 'Analgesic / Antipyretic',
    defaultRx: { dose: '5', frequency: 'TDS', timing: 'After food', durationDays: 3 },
  },
  {
    id: 'med-ibuprofen-400',
    name: 'Ibuprofen 400',
    generic: 'Ibuprofen',
    form: 'Tablet',
    strength: '400 mg',
    category: 'NSAID',
    allergyClasses: ['NSAID', 'Ibuprofen'],
    defaultRx: { dose: '1', frequency: 'BD', timing: 'After food', durationDays: 3 },
  },
  {
    id: 'med-diclofenac-50',
    name: 'Diclofenac 50',
    generic: 'Diclofenac sodium',
    form: 'Tablet',
    strength: '50 mg',
    category: 'NSAID',
    allergyClasses: ['NSAID', 'Diclofenac'],
    defaultRx: { dose: '1', frequency: 'BD', timing: 'After food', durationDays: 5 },
  },
  {
    id: 'med-aspirin-75',
    name: 'Aspirin 75',
    generic: 'Acetylsalicylic acid',
    form: 'Tablet',
    strength: '75 mg',
    category: 'Antiplatelet',
    allergyClasses: ['NSAID', 'Aspirin'],
    defaultRx: { dose: '1', frequency: 'OD', timing: 'After food', durationDays: 30 },
  },
  {
    id: 'med-amoxicillin-500',
    name: 'Amoxicillin 500',
    generic: 'Amoxicillin',
    form: 'Capsule',
    strength: '500 mg',
    category: 'Antibiotic · Penicillin',
    allergyClasses: ['Penicillin', 'Amoxicillin'],
    defaultRx: { dose: '1', frequency: 'TDS', timing: 'After food', durationDays: 5, instructions: 'Complete the full course' },
  },
  {
    id: 'med-augmentin-625',
    name: 'Amoxiclav 625',
    generic: 'Amoxicillin + Clavulanic acid',
    form: 'Tablet',
    strength: '500 mg + 125 mg',
    category: 'Antibiotic · Penicillin',
    allergyClasses: ['Penicillin', 'Amoxicillin'],
    defaultRx: { dose: '1', frequency: 'BD', timing: 'After food', durationDays: 5, instructions: 'Complete the full course' },
  },
  {
    id: 'med-azithromycin-500',
    name: 'Azithromycin 500',
    generic: 'Azithromycin',
    form: 'Tablet',
    strength: '500 mg',
    category: 'Antibiotic · Macrolide',
    defaultRx: { dose: '1', frequency: 'OD', timing: 'Empty stomach', durationDays: 3, instructions: '1 hour before food' },
  },
  {
    id: 'med-cefuroxime-500',
    name: 'Cefuroxime 500',
    generic: 'Cefuroxime axetil',
    form: 'Tablet',
    strength: '500 mg',
    category: 'Antibiotic · Cephalosporin',
    allergyClasses: ['Cephalosporin'],
    defaultRx: { dose: '1', frequency: 'BD', timing: 'After food', durationDays: 5 },
  },
  {
    id: 'med-cotrimoxazole-ds',
    name: 'Co-trimoxazole DS',
    generic: 'Sulfamethoxazole + Trimethoprim',
    form: 'Tablet',
    strength: '800 mg + 160 mg',
    category: 'Antibiotic · Sulfonamide',
    allergyClasses: ['Sulfa', 'Sulfonamide'],
    defaultRx: { dose: '1', frequency: 'BD', timing: 'After food', durationDays: 5 },
  },
  {
    id: 'med-cetirizine-10',
    name: 'Cetirizine 10',
    generic: 'Cetirizine',
    form: 'Tablet',
    strength: '10 mg',
    category: 'Antihistamine',
    defaultRx: { dose: '1', frequency: 'HS', timing: 'At bedtime', durationDays: 5, instructions: 'May cause drowsiness' },
  },
  {
    id: 'med-levocetirizine-syr',
    name: 'Levocetirizine Syrup',
    generic: 'Levocetirizine',
    form: 'Syrup',
    strength: '2.5 mg / 5 ml',
    category: 'Antihistamine',
    defaultRx: { dose: '5', frequency: 'HS', timing: 'At bedtime', durationDays: 5 },
  },
  {
    id: 'med-montelukast-10',
    name: 'Montelukast 10',
    generic: 'Montelukast',
    form: 'Tablet',
    strength: '10 mg',
    category: 'Leukotriene antagonist',
    defaultRx: { dose: '1', frequency: 'HS', timing: 'At bedtime', durationDays: 14 },
  },
  {
    id: 'med-salbutamol-inh',
    name: 'Salbutamol Inhaler',
    generic: 'Salbutamol',
    form: 'Inhaler',
    strength: '100 mcg / puff',
    category: 'Bronchodilator',
    defaultRx: { dose: '2', frequency: 'SOS', timing: 'Any time', durationDays: 30, instructions: 'For wheeze or breathlessness; max 8 puffs a day' },
  },
  {
    id: 'med-budesonide-inh',
    name: 'Budesonide + Formoterol Inhaler',
    generic: 'Budesonide + Formoterol',
    form: 'Inhaler',
    strength: '200 mcg + 6 mcg',
    category: 'Inhaled corticosteroid',
    defaultRx: { dose: '1', frequency: 'BD', timing: 'Any time', durationDays: 30, instructions: 'Rinse mouth after use' },
  },
  {
    id: 'med-dextromethorphan-syr',
    name: 'Dextromethorphan Cough Syrup',
    generic: 'Dextromethorphan',
    form: 'Syrup',
    strength: '10 mg / 5 ml',
    category: 'Antitussive',
    defaultRx: { dose: '10', frequency: 'TDS', timing: 'After food', durationDays: 5 },
  },
  {
    id: 'med-pantoprazole-40',
    name: 'Pantoprazole 40',
    generic: 'Pantoprazole',
    form: 'Tablet',
    strength: '40 mg',
    category: 'Proton pump inhibitor',
    defaultRx: { dose: '1', frequency: 'OD', timing: 'Empty stomach', durationDays: 14, instructions: '30 minutes before breakfast' },
  },
  {
    id: 'med-ondansetron-4',
    name: 'Ondansetron 4',
    generic: 'Ondansetron',
    form: 'Tablet',
    strength: '4 mg',
    category: 'Antiemetic',
    defaultRx: { dose: '1', frequency: 'SOS', timing: 'Any time', durationDays: 3, instructions: 'If vomiting' },
  },
  {
    id: 'med-ors',
    name: 'ORS Sachet',
    generic: 'Oral rehydration salts',
    form: 'Sachet',
    strength: '21 g',
    category: 'Electrolyte',
    defaultRx: { dose: '1', frequency: 'TDS', timing: 'Any time', durationDays: 3, instructions: 'Dissolve in 1 litre of clean water' },
  },
  {
    id: 'med-amlodipine-5',
    name: 'Amlodipine 5',
    generic: 'Amlodipine',
    form: 'Tablet',
    strength: '5 mg',
    category: 'Antihypertensive · CCB',
    defaultRx: { dose: '1', frequency: 'OD', timing: 'After food', durationDays: 30 },
  },
  {
    id: 'med-telmisartan-40',
    name: 'Telmisartan 40',
    generic: 'Telmisartan',
    form: 'Tablet',
    strength: '40 mg',
    category: 'Antihypertensive · ARB',
    defaultRx: { dose: '1', frequency: 'OD', timing: 'After food', durationDays: 30 },
  },
  {
    id: 'med-metformin-500',
    name: 'Metformin 500',
    generic: 'Metformin',
    form: 'Tablet',
    strength: '500 mg',
    category: 'Antidiabetic',
    defaultRx: { dose: '1', frequency: 'BD', timing: 'With food', durationDays: 30 },
  },
  {
    id: 'med-atorvastatin-10',
    name: 'Atorvastatin 10',
    generic: 'Atorvastatin',
    form: 'Tablet',
    strength: '10 mg',
    category: 'Statin',
    defaultRx: { dose: '1', frequency: 'HS', timing: 'At bedtime', durationDays: 30 },
  },
  {
    id: 'med-levothyroxine-50',
    name: 'Levothyroxine 50',
    generic: 'Levothyroxine',
    form: 'Tablet',
    strength: '50 mcg',
    category: 'Thyroid hormone',
    defaultRx: { dose: '1', frequency: 'OD', timing: 'Empty stomach', durationDays: 30, instructions: '30–60 minutes before breakfast' },
  },
  {
    id: 'med-vitd3-60k',
    name: 'Vitamin D3 60K',
    generic: 'Cholecalciferol',
    form: 'Capsule',
    strength: '60,000 IU',
    category: 'Vitamin',
    defaultRx: { dose: '1', frequency: 'WEEKLY', timing: 'After food', durationDays: 56 },
  },
  {
    id: 'med-saline-nasal',
    name: 'Saline Nasal Spray',
    generic: 'Sodium chloride 0.65%',
    form: 'Spray',
    strength: '0.65%',
    category: 'Nasal decongestant',
    defaultRx: { dose: '2', frequency: 'TDS', timing: 'Any time', durationDays: 7, instructions: '2 sprays in each nostril' },
  },
  {
    id: 'med-ciprofloxacin-eye',
    name: 'Ciprofloxacin Eye Drops',
    generic: 'Ciprofloxacin 0.3%',
    form: 'Drops',
    strength: '0.3%',
    category: 'Ophthalmic antibiotic',
    defaultRx: { dose: '1', frequency: 'QID', timing: 'Any time', durationDays: 5, instructions: '1 drop in the affected eye' },
  },
  {
    id: 'med-mupirocin-oint',
    name: 'Mupirocin Ointment',
    generic: 'Mupirocin 2%',
    form: 'Ointment',
    strength: '2%',
    category: 'Topical antibiotic',
    defaultRx: { dose: '1', frequency: 'TDS', timing: 'Any time', durationDays: 5, instructions: 'Apply a thin layer to the affected area' },
  },
];

/* ------------------------------------------------------------------ */
/* Regimen vocabulary                                                  */
/* ------------------------------------------------------------------ */

export const FREQUENCY_OPTIONS: {
  code: FrequencyCode;
  pattern: string;
  label: string;
  /** Doses per day used for quantity calculation (null = not daily) */
  perDay: number;
}[] = [
  { code: 'OD', pattern: '1-0-0', label: 'Once daily', perDay: 1 },
  { code: 'BD', pattern: '1-0-1', label: 'Twice daily', perDay: 2 },
  { code: 'TDS', pattern: '1-1-1', label: 'Three times daily', perDay: 3 },
  { code: 'QID', pattern: '1-1-1-1', label: 'Four times daily', perDay: 4 },
  { code: 'HS', pattern: '0-0-1', label: 'At bedtime', perDay: 1 },
  { code: 'SOS', pattern: 'SOS', label: 'Only when needed', perDay: 2 },
  { code: 'STAT', pattern: 'STAT', label: 'Single dose now', perDay: 1 },
  { code: 'WEEKLY', pattern: '1/wk', label: 'Once a week', perDay: 1 / 7 },
];

export const TIMING_OPTIONS: MedicineTiming[] = [
  'After food',
  'Before food',
  'With food',
  'Empty stomach',
  'At bedtime',
  'Any time',
];

export const MEDICINE_FORMS: MedicineForm[] = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Inhaler',
  'Drops',
  'Ointment',
  'Cream',
  'Sachet',
  'Spray',
];

export const DURATION_PRESETS = [3, 5, 7, 10, 14, 30];

export const COMMON_DIAGNOSES = [
  'Acute upper respiratory tract infection',
  'Acute pharyngitis',
  'Acute bronchitis',
  'Asthma – partly controlled',
  'Allergic rhinitis',
  'Viral fever',
  'Acute gastroenteritis',
  'Gastritis / dyspepsia',
  'Essential hypertension',
  'Hypertension – uncontrolled',
  'Type 2 diabetes mellitus',
  'Hypothyroidism',
  'Dyslipidaemia',
  'Tension-type headache',
  'Migraine',
  'Low back pain',
  'Urinary tract infection',
  'Vitamin D deficiency',
  'Routine health check – no abnormality',
];

export const COMMON_LAB_TESTS = [
  'CBC',
  'CRP',
  'Fasting blood sugar',
  'HbA1c',
  'Lipid profile',
  'Thyroid profile (TSH, T3, T4)',
  'Renal function test',
  'Liver function test',
  'Urine routine',
  'Chest X-ray (PA view)',
  'ECG (12-lead)',
  'Vitamin D (25-OH)',
  'Spirometry',
];

export const ADVICE_SNIPPETS = [
  'Drink plenty of fluids (2–3 litres a day).',
  'Take adequate rest.',
  'Steam inhalation twice a day.',
  'Warm saline gargles 3–4 times a day.',
  'Low-salt diet; walk 30 minutes daily.',
  'Avoid oily and spicy food.',
  'Monitor BP at home and keep a log.',
  'Return immediately if symptoms worsen or high fever persists beyond 3 days.',
];

export const FOLLOW_UP_PRESETS: { days: number; label: string }[] = [
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 30, label: '1 month' },
  { days: 90, label: '3 months' },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function doseUnit(form: MedicineForm, amount = 1): string {
  const plural = amount > 1;
  switch (form) {
    case 'Tablet':
      return plural ? 'tabs' : 'tab';
    case 'Capsule':
      return plural ? 'caps' : 'cap';
    case 'Syrup':
    case 'Suspension':
      return 'ml';
    case 'Injection':
      return plural ? 'doses' : 'dose';
    case 'Inhaler':
      return plural ? 'puffs' : 'puff';
    case 'Drops':
      return plural ? 'drops' : 'drop';
    case 'Ointment':
    case 'Cream':
      return 'application';
    case 'Sachet':
      return plural ? 'sachets' : 'sachet';
    case 'Spray':
      return plural ? 'sprays' : 'spray';
  }
}

/** Parse dose strings such as "1", "½", "1½", "1/2", "2.5" into a number. */
export function parseDose(dose: string): number {
  const d = dose.trim().replace(',', '.');
  if (!d) return 0;
  const unicode: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
  let total = 0;
  let rest = d;
  for (const [ch, val] of Object.entries(unicode)) {
    if (rest.includes(ch)) {
      total += val;
      rest = rest.replace(ch, '');
    }
  }
  rest = rest.trim();
  if (!rest) return total;
  if (rest.includes('/')) {
    const [n, m] = rest.split('/').map(Number);
    return total + (m ? n / m : 0);
  }
  const n = Number(rest);
  return Number.isFinite(n) ? total + n : 0;
}

export function frequencyMeta(code: FrequencyCode) {
  return FREQUENCY_OPTIONS.find((f) => f.code === code) ?? FREQUENCY_OPTIONS[0];
}

/** Suggest a dispense quantity from dose × frequency × duration. */
export function suggestQuantity(
  item: Pick<PrescriptionItem, 'form' | 'dose' | 'frequency' | 'durationDays'>
): string {
  const dose = parseDose(item.dose) || 1;
  const freq = frequencyMeta(item.frequency);
  const days = item.frequency === 'STAT' ? 1 : Math.max(1, item.durationDays || 1);
  const doses = item.frequency === 'STAT' ? 1 : Math.ceil(freq.perDay * days);
  const units = Math.ceil(dose * doses);

  switch (item.form) {
    case 'Tablet':
      return `${units} ${units === 1 ? 'tablet' : 'tablets'}`;
    case 'Capsule':
      return `${units} ${units === 1 ? 'capsule' : 'capsules'}`;
    case 'Sachet':
      return `${units} ${units === 1 ? 'sachet' : 'sachets'}`;
    case 'Injection':
      return `${doses} ${doses === 1 ? 'injection' : 'injections'}`;
    case 'Syrup':
    case 'Suspension': {
      const bottles = Math.max(1, Math.ceil((dose * doses) / 100));
      return `${bottles} × 100 ml ${bottles === 1 ? 'bottle' : 'bottles'}`;
    }
    case 'Inhaler':
      return '1 inhaler';
    case 'Ointment':
    case 'Cream':
      return '1 tube';
    case 'Drops':
    case 'Spray':
      return '1 bottle';
  }
}

/** Allergy classes that carry cross-sensitivity risk with a recorded allergy. */
const CROSS_SENSITIVITY: Record<string, string[]> = {
  penicillin: ['Cephalosporin'],
  aspirin: ['NSAID'],
  ibuprofen: ['NSAID'],
  diclofenac: ['NSAID'],
  nsaid: ['NSAID', 'Aspirin'],
};

export type AllergyRisk = { level: 'contraindicated' | 'caution'; allergy: string } | null;

export function checkAllergyRisk(
  medicine: Pick<Medicine, 'allergyClasses' | 'generic' | 'name'>,
  allergies: string[]
): AllergyRisk {
  const classes = [
    ...(medicine.allergyClasses ?? []),
    medicine.generic,
  ].map((c) => c.toLowerCase());

  for (const allergy of allergies) {
    const a = allergy.toLowerCase();
    const aRoot = a.replace(/\s*(drugs?|allergy)$/, '').trim();
    if (classes.some((c) => c && (a.includes(c) || (aRoot.length >= 4 && c.includes(aRoot))))) {
      return { level: 'contraindicated', allergy };
    }
  }
  for (const allergy of allergies) {
    const aRoot = allergy.toLowerCase().replace(/\s*(drugs?|allergy)$/, '').trim();
    const cross = CROSS_SENSITIVITY[aRoot];
    if (cross && cross.some((c) => classes.includes(c.toLowerCase()))) {
      return { level: 'caution', allergy };
    }
  }
  return null;
}

export function formatDoseLine(item: PrescriptionItem): string {
  const freq = frequencyMeta(item.frequency);
  const amount = parseDose(item.dose);
  const unit = doseUnit(item.form, amount);
  const duration =
    item.frequency === 'STAT' ? 'single dose' : `${item.durationDays} ${item.durationDays === 1 ? 'day' : 'days'}`;
  return `${item.dose} ${unit} · ${freq.pattern} (${freq.label.toLowerCase()}) · ${item.timing.toLowerCase()} · ${duration}`;
}

export function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

export function formatLongDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
