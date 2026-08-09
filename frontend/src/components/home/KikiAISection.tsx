'use client';

import React from 'react';

interface AICardProps {
  label: string;
  text: string;
  percentage: number;
  isUrgent?: boolean;
  delay?: string;
}

const AICard: React.FC<AICardProps> = ({ label, text, percentage, isUrgent, delay = '0s' }) => (
  <div className="aic" style={{ animationDelay: delay }}>
    <div className="aich">
      <div className={`aichip ${isUrgent ? 'w' : ''}`}>{label}</div>
      <span className="text-white/20 text-[10px] ml-auto">{percentage}% Confidence</span>
    </div>
    <div className="aict" dangerouslySetInnerHTML={{ __html: text }} />
    <div className="aicf">
      <div className="aicbar">
        <div 
          className="aicfill" 
          style={{ 
            width: `${percentage}%`, 
            background: isUrgent ? 'linear-gradient(90deg, #F59E0B, #FBBF24)' : undefined 
          }} 
        />
      </div>
      <div className="aicpct" style={isUrgent ? { color: '#F59E0B' } : {}}>{percentage}%</div>
    </div>
  </div>
);

const FEATURES = [
  { text: "Lead scoring and intent prediction", delay: "0.1s" },
  { text: "Arrears risk — 30 days early warning", delay: "0.1s" },
  { text: "Automated contractor matching for maintenance", delay: "0.2s" },
  { text: "Listing quality scoring and AVM valuations", delay: "0.2s" },
  { text: "Contract risk analysis and clause flags", delay: "0.3s" }
];

export const KikiAISection: React.FC = () => {
  return (
    <section className="sec sec-dark" id="ai">
      <div className="w">
        <div className="g2">
          <div>
            <div className="lbl" style={{ color: '#2DD4BF' }}>
              <span style={{ background: '#2DD4BF', width: '18px', height: '2px', borderRadius: '99px', display: 'inline-block', marginRight: '8px' }}></span>
              Kiki AI
            </div>
            <h2 className="h2 rv" style={{ color: '#fff' }}>Intelligence woven<br/>through every workflow.</h2>
            <p className="sub rv d1" style={{ color: 'rgba(255,255,255,.46)' }}>
              Kiki doesn&rsquo;t live in a separate tab &mdash; it surfaces insights exactly where you&rsquo;re already working.
            </p>
            
            <div className="mt-[30px] flex flex-col gap-3">
              {FEATURES.map((f, i) => (
                <div key={i} className={`flex items-center gap-2.5 rv d${Math.floor(i/2) + 1}`}>
                  <div className="w-[7px] h-[7px] rounded-full bg-[#2DD4BF] shrink-0"></div>
                  <span className="text-[14px] text-white/55">{f.text}</span>
                </div>
              ))}
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }} className="rv d1">
            <AICard 
              label="Kiki AI · Lead scoring" 
              text='<strong class="text-white">James Whitfield</strong> &mdash; score <strong class="text-teal-400">91/100</strong>. Viewed 5 properties in 72h. High intent detected.'
              percentage={91}
            />
            <AICard 
              label="Risk Alert" 
              text='<strong class="text-white">14 Kensington Gardens</strong> &mdash; risk band <strong class="text-amber-400">High</strong>. Recommend contact today.'
              percentage={84}
              isUrgent
              delay="0.2s"
            />
            <div className="aic" style={{ animationDelay: '0.4s' }}>
              <div className="aich">
                <div className="aichip">KIKI AI</div>
                <span className="text-white/20 text-[10px] ml-auto">Maintenance</span>
              </div>
              <div className="aict">Heating failure at 52 Maple Ave &mdash; <strong className="text-white">Emergency</strong>. Best match: <strong className="text-teal-400">Reliable Gas Ltd</strong> &mdash; 4.9&#9733;, 0.4 mi, available now.</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
