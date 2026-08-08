// mobile/src/components/HelpTooltip.tsx
// Native mobile tooltip/help system for React Native / Expo
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, Modal, Pressable,
  StyleSheet, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const C = {
  navy: '#0B1F33', teal: '#14B8A6', tealLight: '#2DD4BF',
  slate400: '#94A3B8', slate600: '#475569', slate900: '#0F172A',
  white: '#FFFFFF', amber: '#F59E0B', red: '#EF4444', green: '#10B981',
};

// ── FieldHelp ──────────────────────────────────────────────────────────────
interface FieldHelpProps {
  text: string;
  link?: string;
}
export function FieldHelp({ text }: FieldHelpProps) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <TouchableOpacity onPress={() => setVisible(true)} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
        <Ionicons name="help-circle-outline" size={16} color={C.slate400} />
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={s.overlay} onPress={() => setVisible(false)}>
          <View style={s.tooltip}>
            <Text style={s.tooltipText}>{text}</Text>
            <TouchableOpacity onPress={() => setVisible(false)} style={s.tooltipClose}>
              <Text style={s.tooltipCloseText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

// ── InlineHint ─────────────────────────────────────────────────────────────
interface InlineHintProps {
  text: string;
  type?: 'info' | 'warning' | 'success' | 'error';
}
const HINT_COLORS = {
  info:    { bg: '#EFF6FF', text: '#1E40AF', icon: 'information-circle-outline' },
  warning: { bg: '#FFFBEB', text: '#92400E', icon: 'warning-outline' },
  success: { bg: '#F0FDF4', text: '#14532D', icon: 'checkmark-circle-outline' },
  error:   { bg: '#FEF2F2', text: '#991B1B', icon: 'close-circle-outline' },
};
export function InlineHint({ text, type = 'info' }: InlineHintProps) {
  const { bg, text: textColor, icon } = HINT_COLORS[type];
  return (
    <View style={[s.hint, { backgroundColor: bg }]}>
      <Ionicons name={icon as any} size={14} color={textColor} style={{ marginTop: 1 }} />
      <Text style={[s.hintText, { color: textColor }]}>{text}</Text>
    </View>
  );
}

// ── SectionGuide ────────────────────────────────────────────────────────────
interface SectionGuideProps {
  title: string;
  body: string;
  onDismiss?: () => void;
}
export function SectionGuide({ title, body, onDismiss }: SectionGuideProps) {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <View style={s.guide}>
      <Ionicons name="information-circle" size={20} color={C.teal} />
      <View style={s.guideContent}>
        <Text style={s.guideTitle}>{title}</Text>
        <Text style={s.guideBody}>{body}</Text>
      </View>
      <TouchableOpacity
        onPress={() => { setVisible(false); onDismiss?.(); }}
        hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
      >
        <Ionicons name="close" size={16} color={C.slate400} />
      </TouchableOpacity>
    </View>
  );
}

// ── KikiBadge ───────────────────────────────────────────────────────────────
interface KikiBadgeProps {
  score?: number;
  label: string;
  explanation: string;
}
export function KikiBadge({ score, label, explanation }: KikiBadgeProps) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <TouchableOpacity onPress={() => setVisible(true)} style={s.kikiBadge}>
        <View style={s.kikilabel}>
          <Text style={s.kikilabelText}>K</Text>
        </View>
        {score !== undefined && (
          <Text style={s.kikilScore}>{score}/100</Text>
        )}
        <Text style={s.kikilMain}>{label}</Text>
        <Text style={s.whyText}>Why?</Text>
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        <Pressable style={s.overlay} onPress={() => setVisible(false)}>
          <View style={s.kikilModal}>
            <View style={s.kikilModalHeader}>
              <View style={s.kikilIcon}><Text style={s.kikilIconText}>K</Text></View>
              <View>
                <Text style={s.kikilModalTitle}>Kiki AI</Text>
                <Text style={s.kikilModalSub}>{label}</Text>
              </View>
              <TouchableOpacity onPress={() => setVisible(false)} style={{ marginLeft: 'auto' }}>
                <Ionicons name="close" size={20} color={C.slate400} />
              </TouchableOpacity>
            </View>
            <Text style={s.kikilExplain}>{explanation}</Text>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  overlay:          { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  tooltip:          { backgroundColor: C.slate900, borderRadius: 16, padding: 16, maxWidth: 280 },
  tooltipText:      { color: C.white, fontSize: 13, lineHeight: 20, marginBottom: 12 },
  tooltipClose:     { alignSelf: 'flex-end', backgroundColor: C.teal, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 6 },
  tooltipCloseText: { color: C.white, fontSize: 12, fontWeight: '700' },
  hint:             { flexDirection: 'row', gap: 6, padding: 8, borderRadius: 8, marginTop: 6, alignItems: 'flex-start' },
  hintText:         { fontSize: 12, lineHeight: 17, flex: 1 },
  guide:            { flexDirection: 'row', gap: 10, padding: 14, backgroundColor: '#F0FDFA', borderRadius: 14, marginBottom: 16, alignItems: 'flex-start', borderWidth: 1, borderColor: '#99F6E4' },
  guideContent:     { flex: 1 },
  guideTitle:       { fontSize: 13, fontWeight: '700', color: '#0F766E', marginBottom: 2 },
  guideBody:        { fontSize: 12, color: '#115E59', lineHeight: 18 },
  kikiBadge:        { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F0FDFA', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  kikilabel:        { width: 18, height: 18, borderRadius: 5, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' },
  kikilabelText:    { color: C.white, fontSize: 10, fontWeight: '900' },
  kikilScore:       { fontSize: 13, fontWeight: '800', color: '#0F766E', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  kikilMain:        { fontSize: 13, color: C.slate600, flex: 1 },
  whyText:          { fontSize: 11, fontWeight: '700', color: C.teal, textDecorationLine: 'underline' },
  kikilModal:       { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  kikilModalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  kikilIcon:        { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F0FDFA', alignItems: 'center', justifyContent: 'center' },
  kikilIconText:    { fontSize: 12, fontWeight: '900', color: C.teal },
  kikilModalTitle:  { fontSize: 14, fontWeight: '800', color: C.slate900 },
  kikilModalSub:    { fontSize: 12, color: C.slate400 },
  kikilExplain:     { fontSize: 14, color: C.slate600, lineHeight: 22 },
});
