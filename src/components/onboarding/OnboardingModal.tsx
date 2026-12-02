import React, { useEffect, useRef, useState } from 'react';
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
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [touching, setTouching] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const touch = useRef<{ x: number; y: number } | null>(null);
  const go = (index: number, dir: 'next' | 'prev' = 'next') => {
    setDirection(dir);
    setPage((index + slides.length) % slides.length);
    setCycle(value => value + 1);
  };
  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);
  useEffect(() => {
    if (!showOnboarding || paused || hidden || touching) return;
    const timer = window.setTimeout(() => {
      setDirection('next');
      setPage(value => (value + 1) % slides.length);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [showOnboarding, page, cycle, paused, hidden, touching]);
  const clearTouch = () => { touch.current = null; setTouching(false); setDragX(0); setCycle(value => value + 1); };
  if (!showOnboarding) return null;
  const enter = (tab = 'home') => {
    localStorage.setItem('ws_onboarding_complete', 'true');
    setActiveTab(tab); setShowOnboarding(false); window.scrollTo(0, 0);
  };
  return <div className={`reference-onboarding reference-slide-${page} reference-direction-${direction}`}>
    <header className="lemon-nav reference-onboarding-nav"><a href="#top" aria-label="WordScene 처음으로" onClick={() => go(0, 'prev')}><BrandLogo/></a><button className="reference-skip" aria-label="학습 홈으로 바로 가기" onClick={() => enter()}>건너뛰기</button></header>
    <main id="top" className="reference-slide" onKeyDown={event => { if (event.key === 'ArrowRight') { event.preventDefault(); go(page+1); } if (event.key === 'ArrowLeft') { event.preventDefault(); go(page-1, 'prev'); } }}
      onTouchStart={event => {
        if (event.touches.length !== 1 || (event.target as HTMLElement).closest('button,a')) { clearTouch(); return; }
        touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; setTouching(true);
      }}
      onTouchMove={event => {
        if (!touch.current || event.touches.length !== 1) { clearTouch(); return; }
        const dx = event.touches[0].clientX-touch.current.x, dy = event.touches[0].clientY-touch.current.y;
        if (Math.abs(dx) > Math.abs(dy)*1.3) setDragX(Math.max(-80,Math.min(80,dx)));
      }}
      onTouchEnd={event => {
        if (touch.current && event.changedTouches.length) {
          const dx=event.changedTouches[0].clientX-touch.current.x, dy=event.changedTouches[0].clientY-touch.current.y;
          if (Math.abs(dx)>=48 && Math.abs(dx)>Math.abs(dy)*1.3) go(page+(dx<0 ? 1 : -1), dx<0 ? 'next' : 'prev');
        }
        clearTouch();
      }} onTouchCancel={clearTouch}>
      <div className="reference-slide-stage">
        {slides.map((slide, index) => {
          const active = index === page;
          return (
            <section key={index} aria-hidden={!active || undefined} className="reference-slide-content" style={{ translate: active ? `${dragX}px 0` : undefined }} aria-live={paused ? 'polite' : 'off'} aria-label={`소개 ${index+1} / 3`}>
              <div className="reference-slide-heading"><h1 id={active ? "entry-title" : undefined}>{slide.title}</h1>{index !== 2 && <p>{slide.copy}</p>}</div>
              <div className={`reference-slide-art ${index === 0 || index === 2 ? 'reference-grid-paper' : ''}`}>
                {index === 0 ? <Lumi/> : <img src={`/mascots/lumi-${index === 1 ? 'stickers' : 'watering'}.webp`} alt={index === 1 ? '손을 흔들고 학습을 응원하는 루미' : '문장 꽃에 물을 주는 루미'} width="700" height="500"/>}
              </div>
                {index === 0 && <div className="reference-methods" aria-label="읽기 퀴즈 복습"><span><i className="material-symbols-outlined" aria-hidden="true">auto_stories</i>읽기</span><b>·</b><span><i className="material-symbols-outlined" aria-hidden="true">check_box</i>퀴즈</span><b>·</b><span><i className="material-symbols-outlined" aria-hidden="true">refresh</i>복습</span></div>}
                {index === 2 && <p className="reference-garden-caption">{slide.copy}</p>}
            </section>
          );
        })}
      </div>
      <div className="reference-onboarding-actions"><button className="reference-autoplay" aria-label={paused ? '자동 넘김 재생' : '자동 넘김 일시정지'} onClick={() => { setPaused(value => !value); setCycle(value => value+1); }}>{paused ? '▶ 자동 넘김' : 'Ⅱ 자동 넘김'}</button><nav className="reference-dots" aria-label="온보딩 화면 선택">{slides.map((_,i) => <button key={i} aria-label={`소개 ${i+1} 보기`} aria-current={page === i ? 'step' : undefined} onClick={() => go(i, i < page ? 'prev' : 'next')}/>)}</nav>
        <button className="lemon-button" onClick={() => page < 2 ? go(page+1) : enter()}>{slides[page].cta}</button>
        <button className="lemon-link" aria-label="작품 둘러보기" onClick={() => enter('explore')}>먼저 둘러보기</button>
      </div>
    </main>
  </div>;
};
