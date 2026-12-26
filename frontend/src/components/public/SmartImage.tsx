'use client';

import React from 'react';
import { getImageBlob, IDB_PREFIX } from '@/lib/imageDb';

interface SmartImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
  fallbackSrc?: string;
}

const DEFAULT_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#171719"/><text x="400" y="308" font-family="sans-serif" font-size="28" font-weight="700" fill="#5F5E60" text-anchor="middle">FITZONE</text></svg>'
  );

export function SmartImage({
  src,
  fallbackSrc = DEFAULT_PLACEHOLDER,
  alt = '',
  ...rest
}: SmartImageProps) {
  const [resolved, setResolved] = React.useState<string>(() => {
    if (!src) return fallbackSrc;
    if (src.startsWith(IDB_PREFIX)) return fallbackSrc;
    return src;
  });

  React.useEffect(() => {
    let active = true;
    if (!src) {
      Promise.resolve().then(() => {
        if (active) setResolved(fallbackSrc);
      });
      return () => {
        active = false;
      };
    }
    if (!src.startsWith(IDB_PREFIX)) {
      Promise.resolve().then(() => {
        if (active) setResolved(src);
      });
      return () => {
        active = false;
      };
    }
    getImageBlob(src).then((blobUrl) => {
      if (active) setResolved(blobUrl || fallbackSrc);
    });
    return () => {
      active = false;
    };
  }, [src, fallbackSrc]);

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={resolved} alt={alt} {...rest} />;
}
