import React, { useState, useEffect } from 'react';
import { View, Text, Image, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors } from '../theme/colors';

interface UserAvatarProps {
  avatarUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  size?: number;
  fontSize?: number;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export function getInitials(firstName?: string | null, lastName?: string | null): string {
  const f = (firstName || '').replace(/\s+/g, ' ').trim();
  const l = (lastName || '').replace(/\s+/g, ' ').trim();

  // If both first and last name are present
  if (f && l) {
    return `${f.charAt(0)}${l.charAt(0)}`.toUpperCase();
  }

  // If only firstName is present
  if (f) {
    const parts = f.split(' ');
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
    }
    return f.charAt(0).toUpperCase();
  }

  // If only lastName is present
  if (l) {
    return l.charAt(0).toUpperCase();
  }

  return 'VS';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatarUrl,
  firstName,
  lastName,
  size = 40,
  fontSize,
  style,
  textStyle,
}) => {
  const [imageError, setImageError] = useState(false);

  // Reset image error whenever avatarUrl changes
  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

  const initials = getInitials(firstName, lastName);
  const calculatedFontSize = fontSize || Math.round(size * 0.38);


  const containerStyle = [
    styles.container,
    {
      width: size,
      height: size,
      borderRadius: size / 2,
    },
    style,
  ];

  if (avatarUrl && !imageError) {
    return (
      <View style={containerStyle}>
        <Image
          source={{ uri: avatarUrl }}
          style={[
            styles.image,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
            },
          ]}
          onError={() => setImageError(true)}
          resizeMode="cover"
        />
      </View>
    );
  }

  return (
    <View style={containerStyle}>
      <Text
        style={[
          styles.initialsText,
          {
            fontSize: calculatedFontSize,
          },
          textStyle,
        ]}
        numberOfLines={1}
      >
        {initials}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F2C24',
    borderWidth: 1.5,
    borderColor: '#00D09C',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    backgroundColor: colors.surface,
  },
  initialsText: {
    color: '#00D09C',
    fontWeight: '700',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
});
