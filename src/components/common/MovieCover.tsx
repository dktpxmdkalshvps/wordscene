import React, { useState } from 'react';
export const MovieCover = ({ src, title, compact = false }: { src: string; title: string; compact?: boolean }) => {
  const [failed, setFailed] = useState(false);
  return <div className={`lemon-movie-cover${compact ? ' compact' : ''}`}>
    {!failed && src ? <img src={src} alt={`${title} 이미지`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> :
      <div className="lemon-movie-placeholder" role="img" aria-label={`${title} 이미지 준비 중`}><span aria-hidden="true">🎬</span><small>이미지 준비 중</small></div>}
  </div>;
};
