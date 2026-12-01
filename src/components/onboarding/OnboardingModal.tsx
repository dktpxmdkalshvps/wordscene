import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Lumi } from '../common/Lumi';
import { BrandLogo } from '../common/BrandLogo';

const slides = [
  { title: <>하루 5분, 한 문장씩</>, copy: <>루미와 함께 원서와 영화로 배우는 영어</>, cta: '루미와 시작하기' },
  { title: <>작은 학습을 모아<br/>큰 변화로</>, copy: <>매일 한 문장, 스티커처럼<br/>차곡차곡 쌓아가요</>, cta: '첫 문장 만나보기' },
  { title: <>문장 하나가 쌓이면,<br/>나만의 정원</>, copy: <>매일의 학습을 작은 성취로 기록해요</>, cta: '나의 학습 시작하기' },
];
export const OnboardingModal: React.FC = () => {
  const { showOnboarding, setShowOnboarding, setActiveTab } = useApp();
  const [page, setPage] = useState(0);
  if (!showOnboarding) return null;
  const enter = (tab = 'home') => {
    localStorage.setItem('ws_onboarding_complete', 'true');
    setActiveTab(tab); setShowOnboarding(false); window.scrollTo(0, 0);
  };
  return <div className={`reference-onboarding reference-slide-${page}`}>
    <header className="lemon-nav reference-onboarding-nav"><a href="#top" aria-label="WordScene 처음으로" onClick={() => setPage(0)}><BrandLogo/></a><button className="reference-skip" aria-label="학습 홈으로 바로 가기" onClick={() => enter()}>건너뛰기</button></header>
    <main id="top" className="reference-slide" onKeyDown={event => { if (event.key === 'ArrowRight') setPage(p => Math.min(2,p+1)); if (event.key === 'ArrowLeft') setPage(p => Math.max(0,p-1)); }}>
      <section key={page} className="reference-slide-content" aria-live="polite" aria-label={`소개 ${page+1} / 3`}>
        <div className="reference-slide-heading"><h1 id="entry-title">{slides[page].title}</h1>{page !== 2 && <p>{slides[page].copy}</p>}</div>
        <div className={`reference-slide-art ${page === 0 || page === 2 ? 'reference-grid-paper' : ''}`}>
          {page === 0 ? <Lumi/> : <img src={`/mascots/lumi-${page === 1 ? 'stickers' : 'watering'}.webp`} alt={page === 1 ? '손을 흔들고 학습을 응원하는 루미' : '문장 꽃에 물을 주는 루미'} width="700" height="500"/>}
        </div>
        {page === 0 && <div className="reference-methods" aria-label="읽기 퀴즈 복습"><span><i className="material-symbols-outlined" aria-hidden="true">auto_stories</i>읽기</span><b>·</b><span><i className="material-symbols-outlined" aria-hidden="true">check_box</i>퀴즈</span><b>·</b><span><i className="material-symbols-outlined" aria-hidden="true">refresh</i>복습</span></div>}
        {page === 2 && <p className="reference-garden-caption">{slides[page].copy}</p>}
      </section>
      <div className="reference-onboarding-actions"><nav className="reference-dots" aria-label="온보딩 화면 선택">{slides.map((_,i) => <button key={i} aria-label={`소개 ${i+1} 보기`} aria-current={page === i ? 'step' : undefined} onClick={() => setPage(i)}/>)}</nav>
        <button className="lemon-button" onClick={() => page < 2 ? setPage(p => p+1) : enter()}>{slides[page].cta}</button>
        <button className="lemon-link" aria-label="작품 둘러보기" onClick={() => enter('explore')}>먼저 둘러보기</button>
      </div>
    </main>
  </div>;
};
