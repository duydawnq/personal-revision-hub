import {
  BookOpen,
  Code2,
  Compass,
  Cpu,
  FlaskConical,
  Globe2,
  Grid3X3,
  Landmark,
  Languages,
  Music,
  PenTool,
  Sigma,
} from 'lucide-react';
import type { SubjectIconName } from '../types';

interface SubjectIconProps {
  name: string;
  size?: number;
  color?: string;
}

export function SubjectIcon({ name, size = 18, color }: SubjectIconProps) {
  const iconName = name as SubjectIconName;
  const props = { size, color };
  switch (iconName) {
    case 'sigma':
      return <Sigma {...props} />;
    case 'grid':
      return <Grid3X3 {...props} />;
    case 'code':
      return <Code2 {...props} />;
    case 'languages':
      return <Languages {...props} />;
    case 'globe':
      return <Globe2 {...props} />;
    case 'flask':
      return <FlaskConical {...props} />;
    case 'cpu':
      return <Cpu {...props} />;
    case 'music':
      return <Music {...props} />;
    case 'landmark':
      return <Landmark {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'pen':
      return <PenTool {...props} />;
    default:
      return <BookOpen {...props} />;
  }
}
