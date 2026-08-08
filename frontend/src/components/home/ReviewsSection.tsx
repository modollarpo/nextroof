'use client';

import React from 'react';

const REVIEWS = [
  {
    initials: 'SC',
    name: 'Sarah Chen',
    role: 'Senior Agent & Midfield & Co, London',
    text: '“Kiki flagged an arrears risk three weeks before the tenant missed a payment. I had the conversation early and avoided the whole formal notice process. Nothing else does that.”',
    grad: 'linear-gradient(135deg, #0B1F33, #0E7490)',
    delay: '0s'
  },
  {
    initials: 'AO',
    name: 'Amara Okonkwo',
    role: 'Landlord & Lagos & Manchester',
    text: '“I manage 14 properties across Lagos and Manchester. Before nextroof it was spreadsheets and WhatsApp groups. Now it’s one screen, and the payments work in both currencies.”',
    grad: 'linear-gradient(135deg, #7C3AED, #8B5CF6)',
    delay: '0.1s'
  },
  {
    initials: 'DT',
    name: 'David Torres',
    role: 'Plumber & Gas Engineer & Bristol',
    text: '“Job at 8:30am, on site at 10, invoice at 11:45, payment in my account two days later. It used to take weeks chasing people. The contractor experience is genuinely different.”',
    grad: 'linear-gradient(135deg, #059669, #10B981)',
    delay: '0.2s'
  }
];

export const ReviewsSection: React.FC = () => {
  return (
    <section className="sec">
      <div className="w">
        <div className="rv">
          <div className="lbl">What our users say</div>
          <h2 className="h2">Trusted by property<br/>professionals worldwide.</h2>
        </div>
        
        <div className="g3 mt-10">
          {REVIEWS.map((r, i) => (
            <div key={i} className={`rvcard rv ${r.delay !== '0s' ? `d${i}` : ''}`}>
              <div className="stars">★★★★★</div>
              <p className="rvtxt">{r.text}</p>
              <div className="rvau">
                <div className="rvav" style={{ background: r.grad }}>{r.initials}</div>
                <div>
                  <div className="rvn">{r.name}</div>
                  <div className="rvr">{r.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
