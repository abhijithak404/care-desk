/**
 * Minimal string table. The prototype translates navigation, greetings and
 * the most common actions; everything else stays in English.
 */
export type Lang = 'en' | 'hi' | 'kn';

export const LANGS: { code: Lang; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
];

const STRINGS = {
  home: { en: 'Home', hi: 'होम', kn: 'ಮುಖಪುಟ' },
  appointments: { en: 'Visits', hi: 'अपॉइंटमेंट', kn: 'ಭೇಟಿಗಳು' },
  records: { en: 'Records', hi: 'रिकॉर्ड', kn: 'ದಾಖಲೆಗಳು' },
  messages: { en: 'Messages', hi: 'संदेश', kn: 'ಸಂದೇಶಗಳು' },
  profile: { en: 'Profile', hi: 'प्रोफ़ाइल', kn: 'ಪ್ರೊಫೈಲ್' },
  book: { en: 'Book', hi: 'बुक करें', kn: 'ಬುಕ್ ಮಾಡಿ' },
  bookVisit: { en: 'Book a visit', hi: 'अपॉइंटमेंट बुक करें', kn: 'ಭೇಟಿ ಬುಕ್ ಮಾಡಿ' },
  goodMorning: { en: 'Good morning', hi: 'सुप्रभात', kn: 'ಶುಭೋದಯ' },
  goodAfternoon: { en: 'Good afternoon', hi: 'नमस्ते', kn: 'ಶುಭ ಮಧ್ಯಾಹ್ನ' },
  goodEvening: { en: 'Good evening', hi: 'शुभ संध्या', kn: 'ಶುಭ ಸಂಜೆ' },
  checkIn: { en: 'Check in', hi: 'चेक इन करें', kn: 'ಚೆಕ್ ಇನ್' },
  directions: { en: 'Directions', hi: 'रास्ता', kn: 'ದಾರಿ' },
  reschedule: { en: 'Reschedule', hi: 'समय बदलें', kn: 'ಸಮಯ ಬದಲಿಸಿ' },
  cancel: { en: 'Cancel', hi: 'रद्द करें', kn: 'ರದ್ದುಮಾಡಿ' },
  medicines: { en: 'Medicines', hi: 'दवाइयाँ', kn: 'ಔಷಧಿಗಳು' },
  prescriptions: { en: 'Prescriptions', hi: 'पर्चे', kn: 'ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್' },
  reports: { en: 'Reports', hi: 'रिपोर्ट', kn: 'ವರದಿಗಳು' },
  messageClinic: { en: 'Message clinic', hi: 'क्लिनिक को संदेश', kn: 'ಕ್ಲಿನಿಕ್‌ಗೆ ಸಂದೇಶ' },
  callClinic: { en: 'Call clinic', hi: 'क्लिनिक को कॉल', kn: 'ಕ್ಲಿನಿಕ್‌ಗೆ ಕರೆ' },
  taken: { en: 'Taken', hi: 'ले ली', kn: 'ತೆಗೆದುಕೊಂಡೆ' },
  snooze: { en: 'Snooze', hi: 'बाद में', kn: 'ನಂತರ' },
  next: { en: 'Continue', hi: 'आगे बढ़ें', kn: 'ಮುಂದುವರಿಸಿ' },
  done: { en: 'Done', hi: 'हो गया', kn: 'ಆಯಿತು' },
  upcoming: { en: 'Upcoming', hi: 'आने वाले', kn: 'ಮುಂಬರುವ' },
  past: { en: 'Past', hi: 'पिछले', kn: 'ಹಿಂದಿನ' },
  offline: { en: 'You’re offline. Some features are limited.', hi: 'आप ऑफ़लाइन हैं। कुछ सुविधाएँ सीमित हैं।', kn: 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಕೆಲವು ಸೌಲಭ್ಯಗಳು ಸೀಮಿತ.' },
  yourTurnSoon: { en: 'patients ahead of you', hi: 'मरीज़ आपसे पहले', kn: 'ರೋಗಿಗಳು ನಿಮ್ಮ ಮುಂದೆ' },
} as const;

export type StringKey = keyof typeof STRINGS;

export function translate(lang: Lang, key: StringKey): string {
  return STRINGS[key][lang] ?? STRINGS[key].en;
}
