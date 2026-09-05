import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface IconProps {
  color?: string;
  size?: number;
  focused?: boolean;
}

export const HomeIcon: React.FC<IconProps> = ({ color = '#0F172A', size = 22 }) => {
  return (
    <View style={[styles.iconContainer, { width: size, height: size }]}>
      {/* Roof */}
      <View
        style={{
          width: 0,
          height: 0,
          backgroundColor: 'transparent',
          borderStyle: 'solid',
          borderLeftWidth: size * 0.46,
          borderRightWidth: size * 0.46,
          borderBottomWidth: size * 0.38,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
        }}
      />
      {/* House Body */}
      <View
        style={{
          width: size * 0.72,
          height: size * 0.48,
          backgroundColor: color,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        {/* Door cutout */}
        <View
          style={{
            width: size * 0.26,
            height: size * 0.28,
            backgroundColor: '#FFFFFF',
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      </View>
    </View>
  );
};

export const SearchIcon: React.FC<IconProps> = ({ color = '#0F172A', size = 22 }) => {
  const circleSize = size * 0.65;
  const stroke = Math.max(2, size * 0.1);
  return (
    <View style={[styles.iconContainer, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 1,
          left: 1,
          width: circleSize,
          height: circleSize,
          borderRadius: circleSize / 2,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 2,
          right: 2,
          width: stroke,
          height: size * 0.38,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
};

export const CompareIcon: React.FC<IconProps> = ({ color = '#0F172A', size = 22 }) => {
  return (
    <View
      style={[
        styles.iconContainer,
        {
          width: size,
          height: size,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          paddingHorizontal: 2,
          paddingBottom: 2,
        },
      ]}
    >
      {/* 3 comparison chart bars */}
      <View
        style={{
          width: size * 0.22,
          height: size * 0.45,
          backgroundColor: color,
          borderRadius: 2,
        }}
      />
      <View
        style={{
          width: size * 0.22,
          height: size * 0.85,
          backgroundColor: color,
          borderRadius: 2,
        }}
      />
      <View
        style={{
          width: size * 0.22,
          height: size * 0.62,
          backgroundColor: color,
          borderRadius: 2,
        }}
      />
    </View>
  );
};

export const StarIcon: React.FC<IconProps & { filled?: boolean }> = ({
  color = '#F59E0B',
  size = 22,
  filled = false,
}) => {
  return (
    <Text
      style={{
        fontSize: size,
        color: color,
        lineHeight: size + 2,
        textAlign: 'center',
      }}
    >
      {filled ? '★' : '☆'}
    </Text>
  );
};

export const BackArrowIcon: React.FC<IconProps> = ({ color = '#0F172A', size = 24 }) => {
  return (
    <Text
      style={{
        fontSize: size,
        color,
        fontWeight: 'bold',
        textAlign: 'center',
        lineHeight: size + 2,
      }}
    >
      ←
    </Text>
  );
};

export const PlusIcon: React.FC<IconProps> = ({ color = '#0F172A', size = 18 }) => {
  const stroke = 2;
  return (
    <View style={[styles.iconContainer, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: size / 2 - stroke / 2,
          left: 2,
          width: size - 4,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size / 2 - stroke / 2,
          top: 2,
          height: size - 4,
          width: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
    </View>
  );
};

export const CloseIcon: React.FC<IconProps> = ({ color = '#64748B', size = 16 }) => {
  return (
    <Text
      style={{
        fontSize: size,
        color,
        fontWeight: 'bold',
        textAlign: 'center',
        lineHeight: size + 2,
      }}
    >
      ✕
    </Text>
  );
};

export const TrophyIcon: React.FC<IconProps> = ({ size = 20 }) => {
  return (
    <Text style={{ fontSize: size, lineHeight: size + 4 }}>
      🏆
    </Text>
  );
};

export const TrendArrow: React.FC<{ isPositive: boolean; size?: number }> = ({
  isPositive,
  size = 14,
}) => {
  return (
    <Text
      style={{
        fontSize: size,
        color: isPositive ? '#16A34A' : '#DC2626',
        fontWeight: 'bold',
        marginRight: 2,
      }}
    >
      {isPositive ? '▲' : '▼'}
    </Text>
  );
};

export const AIIcon: React.FC<IconProps> = ({ color = '#0F172A', size = 22 }) => {
  return (
    <View style={[styles.iconContainer, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {/* Main curved 4-point AI sparkle */}
        <Path
          d="M12 2C12 7.52 7.52 12 2 12C7.52 12 12 16.48 12 22C12 16.48 16.48 12 22 12C16.48 12 12 7.52 12 2Z"
          fill={color}
        />
        {/* Companion mini sparkle */}
        <Path
          d="M19 1.5C19 3.43 17.43 5 15.5 5C17.43 5 19 6.57 19 8.5C19 6.57 20.57 5 22.5 5C20.57 5 19 3.43 19 1.5Z"
          fill={color}
          opacity={0.8}
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
