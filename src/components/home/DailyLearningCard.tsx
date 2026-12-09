import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

export const DailyLearningCard = ({ preview, workTitle, startQuiz, hasLesson }: { preview: { english: string; korean: string } | null; workTitle?: string; startQuiz: () => void; hasLesson: boolean }) => {
  const { session } = useAuth();
  const { dailyLearning, completeDailyStep, startReviewSession, startRandomSpeedLesson } = useApp();
  const [reading, setReading] = useState(false);
  const readingDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (reading && readingDialog.current && !readingDialog.current.open) readingDialog.current.showModal(); }, [reading]);
  const count = [dailyLearning.reading, dailyLearning.quiz, dailyLearning.review].filter(Boolean).length;
  const begin = () => {
    if (!session) { startQuiz(); return; }
    if (!dailyLearning.reading && preview) setReading(true);
    else if (!dailyLearning.quiz) startQuiz();
    else startReviewSession();
  };
  return <section className="lemon-card reference-daily-card" aria-label="오늘의 학습">
    <header className="reference-daily-heading"><h2>오늘의 학습</h2>{session && <p aria-label={`오늘의 학습 ${count} / 3 완료`} className="reference-daily-count"><b>{count}</b><span>/ 3</span></p>}<img src="/mascots/lumi-peek.webp" alt="카드 위에서 빼꼼 바라보는 루미" width="240" height="190"/></header>
    <div className="reference-daily-rows">
      <button disabled={!preview} onClick={() => setReading(true)}><span className="material-symbols-outlined" aria-hidden="true">auto_stories</span><b>문장 읽기</b><span className="reference-step-end">{session && dailyLearning.reading ? '완료 ✓' : '›'}</span></button>
      <button disabled={!hasLesson} onClick={startQuiz}><span className="material-symbols-outlined" aria-hidden="true">check_box</span><b>퀴즈 풀기</b><span className="reference-step-end">{session && dailyLearning.quiz ? '완료 ✓' : '›'}</span></button>
      <button onClick={session ? startReviewSession : startRandomSpeedLesson}><span className="material-symbols-outlined" aria-hidden="true">refresh</span><b>{session ? '표현 복습' : '표현 연습'}</b><span className="reference-step-end">{session && dailyLearning.review ? '완료 ✓' : '›'}</span></button>
    </div>
    <button className="lemon-button reference-daily-start" disabled={!hasLesson} aria-label="오늘의 학습 시작하기" onClick={begin}>{session && count === 3 ? '오늘도 완료! 다시 학습하기' : '오늘의 학습 시작'}</button>
    {reading && preview && <dialog ref={readingDialog} onCancel={() => setReading(false)} aria-labelledby="daily-reading-title" className="reference-reading-dialog"><h2 id="daily-reading-title">오늘의 문장 읽기</h2><small>{workTitle}</small><blockquote>{preview.english}</blockquote><p>{preview.korean}</p><button className="lemon-button" autoFocus onClick={() => { completeDailyStep('reading'); setReading(false); }}>읽었어요</button><button className="lemon-link" onClick={() => setReading(false)}>닫기</button></dialog>}
  </section>;
};
