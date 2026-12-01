import React from 'react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from './BrandLogo';

export const Header: React.FC = () => {
  const { setActiveTab, showToast } = useApp();
  return <header className="fixed top-0 inset-x-0 z-40 bg-surface/95 border-b border-surface-container-high/60 lg:left-60">
    <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 max-w-[1360px] mx-auto">
      <button className="lg:hidden cursor-pointer text-left" aria-label="WordScene 홈으로" onClick={() => setActiveTab('home')}><BrandLogo/></button>
      <div className="hidden lg:block" />
      <div className="flex items-center gap-2">
        <button onClick={() => showToast('학습 소식은 이곳에서 확인할 수 있어요.')} className="w-10 h-10 rounded-full text-on-surface-variant hover:bg-surface-container-high" title="알림"><span className="material-symbols-outlined text-xl">notifications</span></button>
        <button onClick={() => setActiveTab('profile')} className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface" title="내 프로필"><span className="material-symbols-outlined">person</span></button>
      </div>
    </div>
  </header>;
};
