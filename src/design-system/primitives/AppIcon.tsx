import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Home,
  Info,
  Landmark,
  ListChecks,
  Lock,
  LogOut,
  MapPin,
  Mic,
  MoreHorizontal,
  Paperclip,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sliders,
  Trash2,
  TrendingUp,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useAppTheme } from '../themes/ThemeContext';

const ICON_REGISTRY = {
  alerttriangle: AlertTriangle,
  arrowleft: ArrowLeft,
  barchart2: BarChart2,
  bell: Bell,
  briefcase: Briefcase,
  building2: Building2,
  calendar: Calendar,
  camera: Camera,
  check: Check,
  checkcircle: CheckCircle,
  checksquare: CheckSquare,
  chevronleft: ChevronLeft,
  chevronright: ChevronRight,
  circle: Circle,
  clock: Clock,
  edit2: Edit2,
  eye: Eye,
  eyeoff: EyeOff,
  filetext: FileText,
  filter: Filter,
  home: Home,
  info: Info,
  landmark: Landmark,
  listchecks: ListChecks,
  lock: Lock,
  logout: LogOut,
  mappin: MapPin,
  mic: Mic,
  morehorizontal: MoreHorizontal,
  paperclip: Paperclip,
  phone: Phone,
  plus: Plus,
  refreshcw: RefreshCw,
  search: Search,
  settings: Settings,
  shield: Shield,
  sliders: Sliders,
  trash2: Trash2,
  trendingup: TrendingUp,
  user: User,
  users: Users,
  wifioff: WifiOff,
  x: X,
} as const;

export type IconName =
  | 'AlertTriangle'
  | 'ArrowLeft'
  | 'BarChart2'
  | 'Bell'
  | 'Briefcase'
  | 'Building2'
  | 'Calendar'
  | 'Camera'
  | 'Check'
  | 'CheckCircle'
  | 'CheckSquare'
  | 'ChevronLeft'
  | 'ChevronRight'
  | 'Circle'
  | 'Clock'
  | 'Edit2'
  | 'Eye'
  | 'EyeOff'
  | 'FileText'
  | 'Filter'
  | 'Home'
  | 'Info'
  | 'Landmark'
  | 'ListChecks'
  | 'Lock'
  | 'LogOut'
  | 'MapPin'
  | 'Mic'
  | 'MoreHorizontal'
  | 'Paperclip'
  | 'Phone'
  | 'Plus'
  | 'RefreshCw'
  | 'Search'
  | 'Settings'
  | 'Shield'
  | 'Sliders'
  | 'Trash2'
  | 'TrendingUp'
  | 'User'
  | 'Users'
  | 'WifiOff'
  | 'X'
  | (string & {});

export interface AppIconProps extends ViewProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  children?: React.ReactNode;
}

export function resolveIconComponent(name: string) {
  const normalized = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[-_\s]/g, '');
  return ICON_REGISTRY[normalized as keyof typeof ICON_REGISTRY] ?? Circle;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 20,
  color,
  strokeWidth = 1.85,
  children,
  style,
  accessibilityLabel,
  ...rest
}) => {
  const { theme } = useAppTheme();
  const resolvedColor = color ?? theme.text;
  const IconComponent = resolveIconComponent(name);

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style as ViewStyle,
      ]}
      accessibilityLabel={accessibilityLabel}
      {...rest}
    >
      {children ?? (
        <IconComponent
          size={size}
          color={resolvedColor}
          strokeWidth={strokeWidth}
        />
      )}
    </View>
  );
};
