import { useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface Props {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  tiltMax?: number;
}

/**
 * Carte 3D avec perspective, inclinaison douce au survol et voile bleu très léger sur toute la carte.
 * Respecte prefers-reduced-motion.
 */
export function Card3D({ children, className = '', onClick, tiltMax = 6 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const reduit = useReducedMotion();
  const [rot, setRot] = useState({ x: 0, y: 0, actif: false });

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduit || !ref.current) {
      setRot((r) => ({ ...r, actif: true }));
      return;
    }
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setRot({
      x: (0.5 - py) * tiltMax * 2,
      y: (px - 0.5) * tiltMax * 2,
      actif: true,
    });
  };

  const onLeave = () => setRot({ x: 0, y: 0, actif: false });

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseEnter={() => setRot((r) => ({ ...r, actif: true }))}
      onMouseLeave={onLeave}
      onClick={onClick}
      animate={
        reduit
          ? undefined
          : {
              rotateX: rot.x,
              rotateY: rot.y,
              y: rot.actif ? -4 : 0,
            }
      }
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      style={{ transformPerspective: 900, transformStyle: 'preserve-3d' }}
      className={`card overflow-hidden transition-all duration-200 ${
        rot.actif ? 'shadow-lift border-primary-light/70' : ''
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Voile bleu très léger couvrant toute la carte au survol */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
          rot.actif ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'linear-gradient(145deg, rgb(var(--c-primary-light) / 0.08) 0%, rgb(var(--c-primary) / 0.06) 100%)',
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
