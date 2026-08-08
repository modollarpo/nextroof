'use client';

import React, { useEffect, useState } from 'react';

interface StatItemProps {
  id: string;
  target: number;
  suffix?: string;
  prefix?: string;
  label: string;
  delay?: string;
}

const StatItem: React.FC<StatItemProps> = ({ id, target, suffix, prefix, label, delay = '0s' }) => {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        let startTimestamp: number | null = null;
        const duration = 1800;
        
        const step = (timestamp: number) => {
          if (!startTimestamp) startTimestamp = timestamp;
          const progress = Math.min((timestamp - startTimestamp) / duration, 1);
          // Ease out cubic
          const easeProgress = 1 - Math.pow(1 - progress, 3);
          setValue(Math.round(easeProgress * target));
          
          if (progress < 1) {
            window.requestAnimationFrame(step);
          }
        };
        
        window.requestAnimationFrame(step);
        observer.disconnect();
      }
    }, { threshold: 0.15 });

    const el = document.getElementById(id);
    if (el) observer.observe(el);

    return () => observer.disconnect();
  }, [id, target]);

  return (
    <div className="si rv" id={id} style={{ animationDelay: delay }}>
      <div className="sv">
        {prefix}{value}{suffix && <s>{suffix}</s>}
      </div>
      <div className="sl">{label}</div>
    </div>
  );
};

export const StatsBar: React.FC = () => {
  return (
    <section className="sec sec-dark">
      <div className="w">
        <div className="sbg">
          <StatItem id="sb-p" target={48} suffix="k" label="Properties on platform" />
          <StatItem id="sb-a" target={3} suffix="k" label="Active estate agents" delay="0.1s" />
          <StatItem id="sb-r" target={4} prefix="£" suffix="M" label="Rent processed monthly" delay="0.2s" />
          <StatItem id="sb-m" target={6} label="Global markets" delay="0.3s" />
        </div>
      </div>
    </section>
  );
};
