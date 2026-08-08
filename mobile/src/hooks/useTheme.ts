import { useMemo } from 'react';
import { colors, spacing, typography, borderRadius, shadows } from '@/lib/theme';

export function useTheme() {
  return useMemo(() => ({ colors, spacing, typography, borderRadius, shadows }), []);
}
