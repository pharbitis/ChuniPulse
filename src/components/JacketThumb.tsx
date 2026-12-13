import { useState } from 'react';

interface JacketThumbProps {
  src: string;
  title: string;
  size?: number;
}

export function JacketThumb({ src, title, size = 64 }: JacketThumbProps) {
  const [failed, setFailed] = useState(false);
  const initial = (title.trim()[0] || 'C').toUpperCase();

  return (
    <div
      className="jacket-wrap"
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
    >
      {!failed ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="jacket-fallback">{initial}</span>
      )}
    </div>
  );
}
