// mobile/src/screens/OnboardingScreen.tsx
// Role-aware onboarding with swipeable slides, tooltips, and CTAs
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Dimensions, Platform, StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SectionGuide } from '../components/HelpTooltip';

const { width: W } = Dimensions.get('window');

const C = {
  navy: '#0B1F33', teal: '#14B8A6', tealBright: '#2DD4BF',
  white: '#FFFFFF', slate50: '#F8FAFC', slate400: '#94A3B8', slate700: '#334155',
};

type Role = 'agent' | 'landlord' | 'tenant' | 'contractor' | 'investor' | 'buyer';

interface Slide {
  icon: string;
  title: string;
  body: string;
  tip?: string;
}

const SLIDES: Record<Role, Slide[]> = {
  agent: [
    { icon: '🏠', title: 'Manage your portfolio', body: 'Add listings, sync with Zoopla Alto, and manage your entire property book from one place.', tip: 'Pro tip: Use Kiki AVM to price listings instantly before they go live.' },
    { icon: '🤖', title: 'Kiki AI works for you', body: 'Every lead is scored 0–100. Hot leads (75+) are flagged for immediate follow-up. Kiki predicts arrears 30 days early.', tip: 'Pro tip: Check the CRM daily — Kiki updates lead scores in real time.' },
    { icon: '📋', title: 'Digital contracts', body: 'Generate ASTs, offer letters, and tenancy agreements in seconds. Blockchain-verified signatures — no printing needed.', tip: 'Pro tip: Use the Digital Handshake to confirm rent increases without dispute.' },
    { icon: '🌍', title: 'Global markets', body: 'nextroof works across UK, Nigeria, Ghana, Kenya, South Africa, and UAE. Switch markets in one tap.', tip: 'Pro tip: The diaspora module lets you support overseas investors directly.' },
  ],
  landlord: [
    { icon: '💷', title: 'Rent collection, automated', body: 'Tenants pay through the app. Funds land in your wallet same day. Automatic receipts, statements, and HMRC-ready reports.', tip: 'Pro tip: Enable auto-reminders 3 days before rent is due to reduce late payments.' },
    { icon: '⚠️', title: 'Arrears prediction', body: 'Kiki AI flags tenants at risk of missing payments up to 30 days before it happens — giving you time to act.', tip: 'Pro tip: A Kiki "At Risk" flag means call your tenant today, not after the payment date.' },
    { icon: '🔒', title: 'Compliance made easy', body: 'Gas safety, EPC, EICR, HMO licensing — all tracked with 90-day and 30-day expiry alerts. Book renewals in one tap.', tip: 'Pro tip: Upload certificate photos directly from your phone.' },
    { icon: '📊', title: 'Portfolio intelligence', body: 'Yield, occupancy rate, maintenance cost per property, and income forecasting — all in one dashboard.', tip: 'Pro tip: The analytics page shows which properties are underperforming their area average.' },
  ],
  tenant: [
    { icon: '🏡', title: 'Your rental, simplified', body: 'Pay rent, log issues, sign documents, and chat with your agent — all in one place.', tip: 'Pro tip: Log maintenance with a photo — Kiki AI will classify severity and assign a contractor automatically.' },
    { icon: '🎖️', title: 'Build your Tenant Passport', body: 'Every on-time payment builds your rental credit score. Share it with any landlord to skip lengthy referencing.', tip: 'Pro tip: Link open banking to add +8 points to your passport score instantly.' },
    { icon: '💬', title: 'Direct communication', body: 'Message your agent or landlord directly. No missed calls, no lost email chains — full audit trail.', tip: 'Pro tip: Use the maintenance chat to attach photos and track progress in real time.' },
    { icon: '📄', title: 'All your documents', body: 'Tenancy agreement, deposit receipt, inspection reports — all stored securely and downloadable anytime.', tip: 'Pro tip: Blockchain-verified documents cannot be altered — always the authoritative copy.' },
  ],
  contractor: [
    { icon: '🔧', title: 'Jobs matched to your trades', body: 'nextroof matches maintenance jobs to your skills and location. Accept, quote, and complete — all in the app.', tip: 'Pro tip: Set your availability calendar to get matched to more jobs in your area.' },
    { icon: '📸', title: 'Photo evidence built in', body: 'Upload before/after photos directly on the job. Quotes and invoices generated automatically from your hours and materials.', tip: 'Pro tip: Completing jobs quickly and with photos boosts your match priority.' },
    { icon: '💰', title: 'Fast payment', body: 'Payment released as soon as the landlord approves job completion. Usually same or next business day.', tip: 'Pro tip: Jobs with a Kiki "Emergency" flag pay a 15% premium rate.' },
    { icon: '⭐', title: 'Build your reputation', body: 'Every completed job builds your profile. Higher-rated contractors get priority matching for premium properties.', tip: 'Pro tip: Ask tenants and agents to leave a review after each job.' },
  ],
  investor: [
    { icon: '📊', title: 'Live yield calculator', body: 'Gross yield, net yield, cash-on-cash return, and mortgage sensitivity analysis powered by Kiki AI.', tip: 'Pro tip: Use the heatmap to compare rental yields across cities in all 6 markets.' },
    { icon: '🗺️', title: 'Cross-market heatmap', body: 'Compare rental yields, price growth, and rental demand across UK, Nigeria, Ghana, Kenya, South Africa, and UAE.', tip: 'Pro tip: Filter by region code to spot emerging markets with above-average yields.' },
    { icon: '💼', title: 'Portfolio tracker', body: 'Save and track your property analyses. Monitor total invested, average yield, and projected profit over time.', tip: 'Pro tip: Each saved analysis gets a Kiki AI rating — revisit underperformers quarterly.' },
    { icon: '🤖', title: 'Kiki AI insights', body: 'AI-powered property assessment with rating, recommendations, and sensitivity analysis for every deal you evaluate.', tip: 'Pro tip: Kiki flags deals that match your investment criteria — check your personalised recommendations daily.' },
  ],
  buyer: [
    { icon: '🔍', title: 'Smart property search', body: 'Search properties with AI-powered filters. Natural language queries let you describe what you want, and Kiki finds it.', tip: 'Pro tip: Save your searches and get instant alerts when matching properties are listed.' },
    { icon: '❤️', title: 'Saved properties', body: 'Bookmark properties you love. Compare side by side and share with family or your agent with one tap.', tip: 'Pro tip: Set up price-drop alerts for saved properties to never miss a deal.' },
    { icon: '📅', title: 'Book viewings', body: 'Request viewings directly from the app. Get instant confirmation from the agent and add to your calendar.', tip: 'Pro tip: Virtual viewings are available for out-of-area properties.' },
    { icon: '💰', title: 'Mortgage & costs', body: 'Estimated monthly costs, stamp duty, and affordability checks built into every property you view.', tip: 'Pro tip: Kiki's affordability estimator uses your budget to recommend properties in the right price range.' },
  ],
};

interface Props {
  navigation: any;
}

export default function OnboardingScreen({ navigation }: Props) {
  const [role, setRole]     = useState<Role | null>(null);
  const [slide, setSlide]   = useState(0);
  const [phase, setPhase]   = useState<'role' | 'slides' | 'done'>('role');
  const scrollRef = useRef<ScrollView>(null);

  const slides = role ? SLIDES[role] : [];
  const isLast  = slide === slides.length - 1;

  const goNext = () => {
    if (isLast) {
      setPhase('done');
    } else {
      const next = slide + 1;
      setSlide(next);
      scrollRef.current?.scrollTo({ x: next * W, animated: true });
    }
  };

  const goPrev = () => {
    if (slide > 0) {
      const prev = slide - 1;
      setSlide(prev);
      scrollRef.current?.scrollTo({ x: prev * W, animated: true });
    }
  };

  const selectRole = (r: Role) => {
    setRole(r);
    setSlide(0);
    setPhase('slides');
  };

  const ROLES: { key: Role; label: string; icon: string; desc: string }[] = [
    { key: 'agent',      label: 'Agent',       icon: '🤝', desc: 'Manage listings, CRM & tenancies' },
    { key: 'landlord',   label: 'Landlord',     icon: '🏘️', desc: 'Rent, compliance & portfolio' },
    { key: 'tenant',     label: 'Tenant',       icon: '🏡', desc: 'Pay rent, maintenance & documents' },
    { key: 'investor',   label: 'Investor',     icon: '📊', desc: 'Yield analysis & portfolio' },
    { key: 'buyer',      label: 'Buyer',        icon: '🔍', desc: 'Search & property tracking' },
    { key: 'contractor', label: 'Contractor',   icon: '🔧', desc: 'Jobs, invoicing & payments' },
  ];

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.navy}/>

      {/* ── Role selection ── */}
      {phase === 'role' && (
        <View style={s.phase}>
          <View style={s.logoRow}>
            <View style={s.mark}>
              <Text style={s.markText}>n</Text>
            </View>
            <Text style={s.logoWord}>extroof</Text>
          </View>
          <Text style={s.heroTitle}>How will you use{'\n'}nextroof?</Text>
          <Text style={s.heroSub}>We'll personalise your experience based on your role.</Text>
          <View style={s.roleGrid}>
            {ROLES.map(r => (
              <TouchableOpacity key={r.key} style={s.roleCard} onPress={() => selectRole(r.key)}>
                <Text style={s.roleIcon}>{r.icon}</Text>
                <Text style={s.roleLabel}>{r.label}</Text>
                <Text style={s.roleDesc}>{r.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity onPress={() => navigation.replace('Dashboard')}>
            <Text style={s.skipText}>Skip — I'll set this up later</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Slides ── */}
      {phase === 'slides' && role && (
        <View style={s.phase}>
          <View style={s.slideHeader}>
            <TouchableOpacity onPress={() => setPhase('role')} style={s.backBtn}>
              <Ionicons name="arrow-back" size={20} color={C.tealBright}/>
            </TouchableOpacity>
            <View style={s.dots}>
              {slides.map((_, i) => (
                <View key={i} style={[s.dot, i === slide && s.dotActive]}/>
              ))}
            </View>
            <TouchableOpacity onPress={() => navigation.replace('Dashboard')}>
              <Text style={s.skipText}>Skip</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            ref={scrollRef}
            horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            scrollEnabled={false}
            style={{ flex: 1 }}
          >
            {slides.map((sl, i) => (
              <View key={i} style={[s.slide, { width: W }]}>
                <Text style={s.slideIcon}>{sl.icon}</Text>
                <Text style={s.slideTitle}>{sl.title}</Text>
                <Text style={s.slideBody}>{sl.body}</Text>
                {sl.tip && (
                  <View style={s.tipBox}>
                    <Ionicons name="bulb-outline" size={16} color={C.teal}/>
                    <Text style={s.tipText}>{sl.tip}</Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>

          <View style={s.navRow}>
            <TouchableOpacity
              onPress={goPrev}
              disabled={slide === 0}
              style={[s.navBtn, s.navBtnSecondary, slide === 0 && s.navBtnDisabled]}
            >
              <Ionicons name="arrow-back" size={18} color={slide === 0 ? C.slate400 : C.navy}/>
            </TouchableOpacity>
            <TouchableOpacity onPress={goNext} style={[s.navBtn, s.navBtnPrimary]}>
              <Text style={s.navBtnText}>{isLast ? 'Get started' : 'Next'}</Text>
              {!isLast && <Ionicons name="arrow-forward" size={18} color={C.navy}/>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Done ── */}
      {phase === 'done' && (
        <View style={[s.phase, s.donePhase]}>
          <Text style={s.doneIcon}>🎉</Text>
          <Text style={s.doneTitle}>You're all set!</Text>
          <Text style={s.doneSub}>
            Your nextroof account is ready. Your dashboard is personalised for your role as{' '}
            <Text style={{ color: C.tealBright, fontWeight: '800' }}>{role}</Text>.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.replace('Dashboard')}
            style={s.doneBtn}
          >
            <Text style={s.doneBtnText}>Open my dashboard</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root:           { flex: 1, backgroundColor: C.navy },
  phase:          { flex: 1, paddingHorizontal: 24, paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingBottom: 32 },
  logoRow:        { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 32 },
  mark:           { width: 32, height: 32, borderRadius: 9, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' },
  markText:       { color: C.navy, fontSize: 16, fontWeight: '900' },
  logoWord:       { color: C.white, fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  heroTitle:      { fontSize: 32, fontWeight: '800', color: C.white, letterSpacing: -1, lineHeight: 40, marginBottom: 10 },
  heroSub:        { fontSize: 15, color: C.slate400, lineHeight: 22, marginBottom: 28 },
  roleGrid:       { gap: 12, marginBottom: 24 },
  roleCard:       { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  roleIcon:       { fontSize: 28, marginBottom: 6 },
  roleLabel:      { fontSize: 16, fontWeight: '800', color: C.white, marginBottom: 2 },
  roleDesc:       { fontSize: 13, color: C.slate400 },
  skipText:       { textAlign: 'center', color: C.slate400, fontSize: 14 },
  slideHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backBtn:        { padding: 4 },
  dots:           { flexDirection: 'row', gap: 6 },
  dot:            { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotActive:      { backgroundColor: C.tealBright, width: 18 },
  slide:          { paddingTop: 24, paddingBottom: 16 },
  slideIcon:      { fontSize: 64, marginBottom: 20 },
  slideTitle:     { fontSize: 28, fontWeight: '800', color: C.white, letterSpacing: -0.5, lineHeight: 34, marginBottom: 12 },
  slideBody:      { fontSize: 16, color: C.slate400, lineHeight: 24, marginBottom: 20 },
  tipBox:         { flexDirection: 'row', gap: 8, backgroundColor: 'rgba(20,184,166,0.1)', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(20,184,166,0.2)', alignItems: 'flex-start' },
  tipText:        { flex: 1, fontSize: 13, color: C.tealBright, lineHeight: 19 },
  navRow:         { flexDirection: 'row', gap: 12, marginTop: 16 },
  navBtn:         { flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  navBtnPrimary:  { backgroundColor: C.teal },
  navBtnSecondary:{ backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  navBtnDisabled: { opacity: 0.3 },
  navBtnText:     { color: C.navy, fontSize: 15, fontWeight: '800' },
  donePhase:      { alignItems: 'center', justifyContent: 'center' },
  doneIcon:       { fontSize: 72, marginBottom: 20 },
  doneTitle:      { fontSize: 32, fontWeight: '800', color: C.white, marginBottom: 10, letterSpacing: -0.5 },
  doneSub:        { fontSize: 16, color: C.slate400, textAlign: 'center', lineHeight: 24, marginBottom: 32, maxWidth: 300 },
  doneBtn:        { backgroundColor: C.teal, paddingHorizontal: 32, paddingVertical: 16, borderRadius: 14 },
  doneBtnText:    { color: C.navy, fontSize: 16, fontWeight: '800' },
});
