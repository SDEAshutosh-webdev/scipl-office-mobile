import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  BarChart2,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Compass,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  Filter,
  FolderKanban,
  Home,
  Info,
  Landmark,
  Layers,
  ListChecks,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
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
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useAppTheme } from '../themes/ThemeContext';

const ICON_REGISTRY = {
  alertcircle: AlertCircle,
  alerttriangle: AlertTriangle,
  arrowleft: ArrowLeft,
  arrowupdown: ArrowUpDown,
  barchart2: BarChart2,
  bell: Bell,
  briefcase: Briefcase,
  building2: Building2,
  calendar: Calendar,
  camera: Camera,
  check: Check,
  checkcircle: CheckCircle,
  checksquare: CheckSquare,
  chevrondown: ChevronDown,
  chevronleft: ChevronLeft,
  chevronright: ChevronRight,
  chevronup: ChevronUp,
  circle: Circle,
  clock: Clock,
  compass: Compass,
  edit2: Edit2,
  eye: Eye,
  eyeoff: EyeOff,
  filetext: FileText,
  filter: Filter,
  folderkanban: FolderKanban,
  home: Home,
  info: Info,
  landmark: Landmark,
  layers: Layers,
  listchecks: ListChecks,
  lock: Lock,
  logout: LogOut,
  mappin: MapPin,
  messagesquare: MessageSquare,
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
  slidershorizontal: SlidersHorizontal,
  sparkles: Sparkles,
  trash2: Trash2,
  trendingup: TrendingUp,
  user: User,
  users: Users,
  wifioff: WifiOff,
  x: X,
} as const;

export type IconName =
  | 'AlertCircle'
  | 'AlertTriangle'
  | 'ArrowLeft'
  | 'ArrowUpDown'
  | 'BarChart2'
  | 'Bell'
  | 'Briefcase'
  | 'Building2'
  | 'Calendar'
  | 'Camera'
  | 'Check'
  | 'CheckCircle'
  | 'CheckSquare'
  | 'ChevronDown'
  | 'ChevronLeft'
  | 'ChevronRight'
  | 'ChevronUp'
  | 'Circle'
  | 'Clock'
  | 'Compass'
  | 'Edit2'
  | 'Eye'
  | 'EyeOff'
  | 'FileText'
  | 'Filter'
  | 'FolderKanban'
  | 'Home'
  | 'Info'
  | 'Landmark'
  | 'Layers'
  | 'ListChecks'
  | 'Lock'
  | 'LogOut'
  | 'MapPin'
  | 'MessageSquare'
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
  | 'SlidersHorizontal'
  | 'Sparkles'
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
