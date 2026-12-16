import {
  Award,
  BookOpen,
  Briefcase,
  Camera,
  Clapperboard,
  Film,
  Frame,
  Layers,
  Monitor,
  Package,
  Palette,
  PenTool,
  Play,
  Shapes,
  Sliders,
  Type,
  Video,
} from 'lucide-react';
import type { ComponentType } from 'react';

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  Frame,
  Shapes,
  Film,
  Type,
  Play,
  BookOpen,
  Layers,
  PenTool,
  Clapperboard,
  Sliders,
  Palette,
  Monitor,
  Package,
  Video,
  Award,
  Camera,
  Briefcase,
};

export const AVAILABLE_ICONS = Object.keys(ICON_MAP);

export function DynamicIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] || Layers;
  return <Icon className={className} />;
}
