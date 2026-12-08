export type DailyStep = 'reading' | 'quiz' | 'review';
export type DailyLearning = { date: string; reading: boolean; quiz: boolean; review: boolean };
export const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const emptyDaily = (): DailyLearning => ({ date: localDay(), reading: false, quiz: false, review: false });
export const loadDaily = (storage: Pick<Storage, 'getItem'> = localStorage): DailyLearning => {
  try {
    const v = JSON.parse(storage.getItem('ws_daily_learning') || 'null');
    if (v?.date === localDay()) return { date: v.date, reading: v.reading === true, quiz: v.quiz === true, review: v.review === true };
  } catch { /* Use a fresh day for invalid stored preferences. */ }
  return emptyDaily();
};
