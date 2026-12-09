import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getNextLearning } from '../../utils/nextLearning';
import { useAuth } from '../../context/AuthContext';

export const NextLearningCard = ({ afterCompletion = false }: { afterCompletion?: boolean }) => {
  const { session } = useAuth();
  const { learningCompletion, reviewItems, works, questionsByWork, startReviewSession, startWorkLesson, setActiveTab } = useApp();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  if (!session || !learningCompletion) return null;
  const { dueCount, nextReviewAt, nextWork } = getNextLearning(reviewItems, works, questionsByWork, learningCompletion, now);
  const reviewDate = nextReviewAt ? new Intl.DateTimeFormat('ko-KR', {
    month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(new Date(nextReviewAt)) : null;
  const start = () => {
    if (dueCount) startReviewSession();
    else if (nextWork) startWorkLesson(nextWork);
    else setActiveTab('explore');
  };
  return <section aria-label="다음에 할 일" className="rounded-3xl border border-primary-fixed-dim bg-primary-container/20 p-5 space-y-3">
    <h2 className="text-lg font-extrabold text-on-surface">{afterCompletion ? '다음 방문은 이렇게 이어가요' : '다시 만나 반가워요! 다음에 할 일'}</h2>
    <p className="text-sm text-on-surface-variant">지난 완주: {learningCompletion.workTitle}</p>
    <p className="text-sm text-on-surface">{dueCount ? `복습할 문장 ${dueCount}개가 기다리고 있어요.`
      : nextWork ? `다음 학습은 ‘${nextWork.koreanTitle}’ 문장 퀴즈예요.` : '새로운 작품을 골라 다음 학습을 시작해 보세요.'}</p>
    {!dueCount && reviewDate && <p className="text-xs text-on-surface-variant">다음 복습: {reviewDate} 이후. 다음 방문 때 복습할 문장을 먼저 안내할게요.</p>}
    {!dueCount && !reviewDate && <p className="text-xs text-on-surface-variant">현재 예정된 오답 복습이 없어요. 다음 방문에도 여기서 학습을 이어가세요.</p>}
    <button onClick={start} className="w-full min-h-12 px-4 py-3 rounded-full bg-primary-container text-on-primary-container border border-primary-fixed-dim font-bold text-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      {dueCount ? `복습 ${dueCount}문장 시작하기` : nextWork ? `${nextWork.koreanTitle} 퀴즈 시작하기` : '다음 작품 고르기'}
    </button>
  </section>;
};
