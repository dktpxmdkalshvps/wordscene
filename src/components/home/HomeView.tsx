import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { LoginPrompt } from '../common/LoginPrompt';
import { useApp } from '../../context/AppContext';
import { getPreviewSentence } from '../../lib/contentService';
import { Lumi } from '../common/Lumi';
import { MovieCover } from '../common/MovieCover';
import { DailyLearningCard } from './DailyLearningCard';
import { NextLearningCard } from '../common/NextLearningCard';

export const HomeView: React.FC = () => {
  const { session } = useAuth();
  const { user, works, questionsByWork, startWorkLesson, setActiveTab } = useApp();
  const current = (session ? works.find(w => !w.isLocked && w.completedSentences < w.totalSentences && questionsByWork[w.id]?.length) : undefined) ?? works.find(w => !w.isLocked && questionsByWork[w.id]?.length);
  const beginCategoryLesson = () => { if (current) startWorkLesson(current); };
  const hasLesson = Boolean(current && questionsByWork[current.id]?.length);
  const preview = current ? getPreviewSentence(questionsByWork, current.id) : null;
  const completed = works.reduce((n,w) => n + w.completedSentences, 0);
  const blooms = works.filter(w => w.completedSentences > 0);
  return <div className="lemon-home">
    <header className="lemon-home-heading"><div><span className="lemon-eyebrow">MY LITTLE LEARNING NOTE</span><h1>{session ? `${user.name}님의 오늘` : '오늘의 문장 학습'}<span className="lemon-dot">.</span></h1><p>부담 없이 한 문장, 루미와 함께해요.</p></div><Lumi/></header>
    <NextLearningCard />
    <div className="lemon-home-grid"><DailyLearningCard preview={preview} workTitle={current?.title} startQuiz={beginCategoryLesson} hasLesson={hasLesson}/>
    {session ? <section className="lemon-card lemon-garden"><div className="lemon-card-heading"><h2>나의 문장 정원</h2><span>{completed}문장</span></div><p>작품별 완료 문장이 작은 꽃이 되었어요.</p><div className="lemon-flower-bed" aria-label={`${completed}개 완료 문장, ${blooms.length}개 학습한 작품`}>{blooms.length ? blooms.map(w => <div className="lemon-flower" key={w.id}><span aria-hidden="true">🌼</span><b>{w.koreanTitle}</b><small>{w.completedSentences}문장</small></div>) : <div className="lemon-empty-garden"><span aria-hidden="true">🌱</span><b>첫 문장을 심어주세요</b><small>학습을 마치면 이곳에 꽃이 피어요.</small></div>}</div><button className="lemon-link" onClick={() => setActiveTab('history')}>나의 학습 기록 보기 →</button></section> : <LoginPrompt />}
    {current && <section className="lemon-card lemon-continue"><div className="lemon-card-heading"><h2>{session ? (current.category === 'cinema' ? '이어서 보는 영화' : '이어서 읽기') : '추천 작품'}</h2><button className="lemon-link" onClick={() => setActiveTab('explore')}>전체 작품 →</button></div><div className="lemon-work-row">{current.category === 'cinema' ? <MovieCover key={current.coverImage} src={current.coverImage} title={current.koreanTitle} compact/> : <div className="lemon-book-cover" aria-hidden="true">✳<span>{current.title}</span></div>}<div><small>{current.author}</small><h3>{current.koreanTitle}</h3>{session && <><progress aria-label="작품 학습 진도" max={Math.max(1,current.totalSentences)} value={current.completedSentences}/><p>{current.completedSentences} / {current.totalSentences} 문장</p></>} </div><button className="lemon-circle" aria-label={`${current.koreanTitle} 학습하기`} onClick={() => startWorkLesson(current)}>→</button></div></section>}
    {preview && <section className="lemon-card lemon-sentence"><span className="lemon-eyebrow">A SENTENCE TO KEEP</span><h2>{current?.category === 'cinema' ? '오늘의 영화 대사' : '오늘의 문장'}</h2><blockquote>{preview.english}</blockquote><p>{preview.korean}</p><small>{current?.title} · {current?.author}</small></section>}
    </div><p className="lemon-home-foot">조금씩, 꾸준히. 오늘의 작은 한 장도 충분해요. ✳</p>
  </div>;
};
