import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type TabIconName =
  | 'home'
  | 'search'
  | 'briefcase'
  | 'notifications'
  | 'person'
  | 'add-circle'
  | 'people'
  | 'business';

interface TabIconProps {
  name: TabIconName;
  color: string;
  focused?: boolean;
  size?: number;
}

export const TabIcon: React.FC<TabIconProps> = ({
  name,
  color,
  focused = false,
  size = 22,
}) => {
  const strokeWidth = focused ? 2.2 : 1.8;
  const fill = focused ? color : 'none';

  switch (name) {
    case 'home':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={focused ? `${color}22` : 'none'}
          />
        </Svg>
      );

    case 'search':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle
            cx="11"
            cy="11"
            r="7"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={focused ? `${color}22` : 'none'}
          />
          <Path
            d="M20 20l-3.8-3.8"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'briefcase':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect
            x="3"
            y="7"
            width="18"
            height="13"
            rx="2"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={focused ? `${color}22` : 'none'}
          />
          <Path
            d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <Path
            d="M3 12h18"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'notifications':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={focused ? `${color}22` : 'none'}
          />
          <Path
            d="M10.3 21a1.94 1.94 0 0 0 3.4 0"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'person':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle
            cx="12"
            cy="8"
            r="4"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={focused ? `${color}22` : 'none'}
          />
          <Path
            d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill={focused ? `${color}22` : 'none'}
          />
        </Svg>
      );

    case 'add-circle':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle
            cx="12"
            cy="12"
            r="9"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={fill === 'none' ? 'none' : `${color}22`}
          />
          <Path
            d="M12 8v8M8 12h8"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'people':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle
            cx="9"
            cy="8"
            r="3.5"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={focused ? `${color}22` : 'none'}
          />
          <Path
            d="M2.5 19.5c0-3 2.9-5 6.5-5s6.5 2 6.5 5"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <Circle cx="16.5" cy="9" r="2.5" stroke={color} strokeWidth={strokeWidth} />
          <Path
            d="M17.5 14.8c2.4.5 4 2 4 4.7"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'business':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect
            x="4"
            y="4"
            width="16"
            height="16"
            rx="2"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={focused ? `${color}22` : 'none'}
          />
          <Path
            d="M9 9h2M13 9h2M9 13h2M13 13h2M10 20v-4h4v4"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );
  }
};
