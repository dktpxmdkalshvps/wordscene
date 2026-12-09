import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from './BrandLogo';

export const Sidebar: React.FC = () => {
  const { session } = useAuth();
  const { activeTab, setActiveTab, reviewItems, user, setShowOnboarding } = useApp();

  const unmasteredCount = session ? reviewItems.filter(r => !r.mastered).length : 0;

  const navItems = [
    { id: 'home', label: '홈', icon: 'home' },
    { id: 'explore', label: '탐색', icon: 'explore' },
    { id: 'learn', label: '학습', icon: 'school' },
    { id: 'review', label: '복습', icon: 'neurology', badge: unmasteredCount > 0 ? unmasteredCount : undefined },
    { id: 'history', label: '기록', icon: 'history' },
  ];

  return (
    <aside className="hidden lg:flex fixed left-0 top-0 h-full w-60 bg-surface-container-lowest/85 backdrop-blur-xl border-r border-surface-container-high/60 z-50 flex-col justify-between py-6 px-4">
      <div className="flex flex-col gap-6">
        <button className="px-2 text-left cursor-pointer" aria-label="WordScene 홈으로" onClick={() => setActiveTab('home')}><BrandLogo/></button>

        {/* Navigation Links */}
        <nav aria-label="주 메뉴" className="flex flex-col gap-1.5 mt-2">
          {navItems.map(item => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between px-4 py-3 rounded-full transition-all cursor-pointer group ${
                  isActive
                    ? 'bg-gradient-to-r from-primary-container/70 to-secondary-fixed/70 text-on-surface font-bold shadow-none'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`material-symbols-outlined text-xl transition-transform group-hover:scale-110 ${
                      isActive ? 'text-primary' : ''
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="text-sm font-semibold">{item.label}</span>
                </div>

                {item.badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-on-secondary text-[11px] font-bold shadow-xs">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Summary Card */}
      <div className="flex flex-col gap-2">
        <div className="p-3.5 rounded-2xl bg-surface-container-low/80 backdrop-blur-md border border-white/60 shadow-none flex items-center justify-between">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => setActiveTab('profile')}
          >
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-secondary-container/40 flex items-center justify-center text-on-secondary-container font-extrabold text-sm">
                {session ? user.level : 'G'}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-primary-container rounded-full border-2 border-surface-container-lowest"></span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-on-surface">{session ? user.name : '로그인 없이 학습 중'}</span>
              <span className="text-[11px] text-on-surface-variant">{session ? '내 프로필' : '로그인하고 기록 저장'}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab('profile')}
              className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors cursor-pointer"
              title="설정"
            >
              <span className="material-symbols-outlined text-lg">settings</span>
            </button>
            <button
              onClick={() => setShowOnboarding(true)}
              className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-secondary transition-colors cursor-pointer"
              title="시작 가이드 / 온보딩"
            >
              <span className="material-symbols-outlined text-lg">help_outline</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
