import { Circle } from 'lucide-react-native';
import { resolveIconComponent } from '@/design-system/primitives/AppIcon';
import {
  contrastRatio,
  darkColors,
  getAccessibleContrastText,
  lightColors,
  vibrantPalette,
} from '@/design-system/tokens/colors';

describe('AppIcon registry & contrast closure', () => {
  const REQUIRED_OPERATIONAL_ICONS = [
    'AlertCircle',
    'AlertTriangle',
    'ArrowLeft',
    'ArrowUpDown',
    'BarChart2',
    'Bell',
    'Briefcase',
    'Building2',
    'Calendar',
    'Camera',
    'Check',
    'CheckCircle',
    'CheckSquare',
    'ChevronDown',
    'ChevronLeft',
    'ChevronRight',
    'ChevronUp',
    'Clock',
    'Compass',
    'Edit2',
    'Eye',
    'EyeOff',
    'FileText',
    'Filter',
    'FolderKanban',
    'Home',
    'Info',
    'Landmark',
    'Layers',
    'ListChecks',
    'Lock',
    'LogOut',
    'MapPin',
    'MessageSquare',
    'Mic',
    'MoreHorizontal',
    'Paperclip',
    'Phone',
    'Plus',
    'RefreshCw',
    'Search',
    'Settings',
    'Shield',
    'Sliders',
    'SlidersHorizontal',
    'Sparkles',
    'Trash2',
    'TrendingUp',
    'User',
    'Users',
    'WifiOff',
    'X',
  ];

  it('resolves every required operational icon without silently falling back to Circle', () => {
    for (const iconName of REQUIRED_OPERATIONAL_ICONS) {
      expect(resolveIconComponent(iconName)).not.toBe(Circle);
    }
  });

  it('computes accessible foreground contrast via actual WCAG contrast ratio and handles invalid hex safely', () => {
    expect(getAccessibleContrastText('#FFD983')).toBe(vibrantPalette.inkLight);
    expect(getAccessibleContrastText('#BCE6E3')).toBe(vibrantPalette.inkLight);
    expect(getAccessibleContrastText('#3454D1')).toBe('#FFFFFF');
    expect(getAccessibleContrastText('#192138')).toBe('#FFFFFF');
    expect(getAccessibleContrastText('#fff')).toBe(vibrantPalette.inkLight);
    expect(getAccessibleContrastText('not-a-color')).toBe('#FFFFFF');
    expect(getAccessibleContrastText(null)).toBe('#FFFFFF');
  });

  it('maintains >= 4.5:1 contrast for light & dark text, primary buttons, and selected navigation items', () => {
    // Light theme normal & muted text
    expect(contrastRatio(lightColors.text, lightColors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lightColors.textSecondary, lightColors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lightColors.textMuted, lightColors.surfaceSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lightColors.primary, lightColors.onPrimary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lightColors.onPrimarySoft, lightColors.expressiveBlueSoft)).toBeGreaterThanOrEqual(4.5);

    // Dark theme normal, muted, primary button & selected navigation
    expect(contrastRatio(darkColors.text, darkColors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkColors.primary, darkColors.onPrimary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkColors.textMuted, darkColors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkColors.textMuted, darkColors.surfaceSubtle)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkColors.onPrimarySoft, darkColors.expressiveBlueSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkColors.onPrimarySoft, darkColors.accentLight)).toBeGreaterThanOrEqual(4.5);
  });
});
