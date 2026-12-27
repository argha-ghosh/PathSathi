// components/Logo.tsx
// PathSathi logo mark (rendered from assets/logo.svg) with an optional wordmark.

import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Colors, Typography } from '../constants/theme';

type Props = {
  size?: number;
  showName?: boolean;
  style?: ViewStyle;
};

export default function Logo({ size = 72, showName = false, style }: Props) {
  return (
    <View style={[styles.wrap, style]}>
      <Image
        source={require('../assets/logo.png')}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityLabel="PathSathi logo"
      />
      {showName ? (
        <Text style={[styles.name, { fontSize: Math.round(size * 0.42) }]}>
          Path<Text style={styles.nameAccent}>Sathi</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  name: {
    marginTop: 10,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  nameAccent: { color: Colors.primary },
});
