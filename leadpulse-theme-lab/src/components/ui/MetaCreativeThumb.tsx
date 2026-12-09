'use client';

import React, { useEffect, useState } from 'react';
import { Play, Video } from 'lucide-react';
import { themeLabApi } from '../../lib/api';

const resolvedThumbCache = new Map<string, string | null>();
const inflightRequests = new Map<string, Promise<string | null>>();

function fetchFreshAdThumb(adId: string): Promise<string | null> {
  if (resolvedThumbCache.has(adId)) {
    return Promise.resolve(resolvedThumbCache.get(adId) || null);
  }
  const existing = inflightRequests.get(adId);
  if (existing) return existing;

  const p = themeLabApi
    .getMetaAdMedia(adId)
    .then((res) => {
      const fresh = res?.posterUrl || res?.imageUrl || null;
      resolvedThumbCache.set(adId, fresh);
      return fresh;
    })
    .catch(() => {
      resolvedThumbCache.set(adId, null);
      return null;
    })
    .finally(() => {
      inflightRequests.delete(adId);
    });

  inflightRequests.set(adId, p);
  return p;
}

interface MetaCreativeThumbProps {
  adId?: string;
  src?: string | null;
  className?: string;
  showPlayBadge?: boolean;
}

export const MetaCreativeThumb: React.FC<MetaCreativeThumbProps> = ({
  adId,
  src,
  className = 'w-11 h-11 rounded-lg',
  showPlayBadge = false,
}) => {
  const cached = adId ? resolvedThumbCache.get(adId) : undefined;
  const [imgSrc, setImgSrc] = useState<string | null>(cached || src || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const next = (adId && resolvedThumbCache.get(adId)) || src || null;
    setImgSrc(next);
    setFailed(false);
  }, [adId, src]);

  const handleError = () => {
    if (adId && (!resolvedThumbCache.has(adId) || (resolvedThumbCache.get(adId) && resolvedThumbCache.get(adId) !== imgSrc))) {
      fetchFreshAdThumb(adId).then((fresh) => {
        if (fresh && fresh !== imgSrc) {
          setImgSrc(fresh);
          setFailed(false);
        } else {
          setFailed(true);
        }
      });
      return;
    }
    setFailed(true);
  };

  return (
    <div
      className={`relative overflow-hidden border border-slate-200 shrink-0 bg-gradient-to-br from-[#2e1065] via-[#4c1d95] to-[#1e1b4b] flex items-center justify-center ${className}`}
    >
      {imgSrc && !failed ? (
        <img
          src={imgSrc}
          alt=""
          referrerPolicy="no-referrer"
          onError={handleError}
          className="w-full h-full object-cover"
        />
      ) : (
        <Video className="w-4 h-4 text-violet-200" />
      )}
      {showPlayBadge && (
        <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
          <span className="w-6 h-6 rounded-full bg-white/95 text-[#6d28d9] flex items-center justify-center shadow-sm">
            <Play className="w-3 h-3 fill-current ml-0.5" />
          </span>
        </span>
      )}
    </div>
  );
};
