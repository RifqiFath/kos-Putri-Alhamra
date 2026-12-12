import React, { useEffect, useRef, useState } from 'react';

/**
 * Komponen ringan untuk animasi masuk saat elemen terlihat di layar (scroll-reveal).
 * Menggunakan IntersectionObserver + transisi CSS GPU tanpa library tambahan.
 */
export const Reveal = ({
  children,
  className = '',
  delay = 0,
}) => {
  const ref = useRef(null);
  const [terlihat, setTerlihat] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || terlihat) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setTerlihat(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [terlihat]);

  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none motion-reduce:transform-none ${
        terlihat ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
};

export default Reveal;
