import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { mixWithWhite, readableTextOn, type Presence, type User } from '@ashossend/shared';

export type Theme = 'light' | 'dark';

export interface Palette {
  bg: string;
  surface: string;
  card: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  soft: string;
}

export function palette(accent: string, theme: Theme): Palette {
  const dark = theme === 'dark';
  return {
    bg: dark ? '#111418' : '#FAF9F8',
    surface: dark ? '#171B20' : '#FFFFFF',
    card: dark ? '#1E2329' : '#F2EFED',
    line: dark ? '#2A3037' : '#E8E3E0',
    text: dark ? '#E9EBEE' : '#24282D',
    muted: dark ? '#929AA3' : '#8D939B',
    accent,
    onAccent: readableTextOn(accent),
    soft: mixWithWhite(accent, 0.9),
  };
}

export function Mark({ size = 52 }: { size?: number }) {
  return (
    <Image
      source={require('../assets/icon.png')}
      style={{ width: size, height: size, borderRadius: size * 0.22 }}
      resizeMode="cover"
    />
  );
}

export function Avatar({ user, size = 44, presence }: { user: User; size?: number; presence?: Presence }) {
  const state = presence ?? user.presence;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: user.avatarColor, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: readableTextOn(user.avatarColor), fontWeight: '700', fontSize: size * 0.4 }}>
        {user.displayName.trim().charAt(0).toUpperCase() || '?'}
      </Text>
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: Math.max(9, size * 0.25),
          height: Math.max(9, size * 0.25),
          borderRadius: 99,
          borderWidth: 2,
          borderColor: '#fff',
          backgroundColor: state === 'online' ? '#10B981' : state === 'away' ? '#F59E0B' : '#A1A1AA',
        }}
      />
    </View>
  );
}

export function Button({
  children,
  onPress,
  color,
  textColor,
  disabled,
  outline,
}: {
  children: ReactNode;
  onPress: () => void;
  color?: string;
  textColor?: string;
  disabled?: boolean;
  outline?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: outline ? 'transparent' : color, borderColor: color, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[styles.buttonText, { color: outline ? color : textColor }]}>{children}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  secure,
  colors,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  secure?: boolean;
  colors: Palette;
  multiline?: boolean;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6, fontWeight: '600' }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        secureTextEntry={secure}
        multiline={multiline}
        placeholderTextColor={colors.muted}
        style={{
          backgroundColor: colors.card,
          color: colors.text,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontSize: 15,
          borderWidth: 1,
          borderColor: colors.line,
          minHeight: multiline ? 70 : undefined,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  buttonText: { fontWeight: '700', fontSize: 15 },
});
