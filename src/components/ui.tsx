import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ApiError } from '@/lib/api';
import { color, font, shadow } from '@/lib/theme';

export type IconName = ComponentProps<typeof Feather>['name'];
export const Icon = ({ name, size = 20, tint = color.ink }: { name: IconName; size?: number; tint?: string }) => <Feather name={name} size={size} color={tint} />;

type TProps = { children: ReactNode; style?: StyleProp<TextStyle>; tint?: string; lines?: number; center?: boolean };
const make = (base: TextStyle, role?: 'header') => function Styled({ children, style, tint, lines, center }: TProps) {
  return <Text role={role === 'header' ? 'heading' : undefined} numberOfLines={lines} style={[base, tint ? { color: tint } : null, center ? { textAlign: 'center' } : null, style]}>{children}</Text>;
};
export const Display = make({ fontFamily: font.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.6, color: color.ink }, 'header');
export const Title = make({ fontFamily: font.head, fontSize: 25, lineHeight: 30, letterSpacing: -0.3, color: color.ink }, 'header');
export const Heading = make({ fontFamily: font.head, fontSize: 18, lineHeight: 24, color: color.ink }, 'header');
export const Strong = make({ fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: color.ink });
export const Body = make({ fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.body });
export const Small = make({ fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: color.muted });

/** Rises into place; index staggers a list. Reanimated skips it when the system asks for reduced motion. */
export const Rise = ({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) =>
  <Animated.View entering={FadeInDown.duration(320).delay(Math.min(index, 8) * 45)} style={style}>{children}</Animated.View>;

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Page frame: optional title bar, scrolling body, optional fixed footer. */
export function Screen({ title, back, right, children, footer, onRefresh, narrow, scroll = true }: {
  title?: string; back?: boolean; right?: ReactNode; children: ReactNode; footer?: ReactNode; onRefresh?: () => Promise<unknown>; narrow?: boolean; scroll?: boolean;
}) {
  const inset = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const width = { maxWidth: narrow ? 560 : 760 };
  // The bar and footer sit inside padding, the scrolling body carries its own: this lines them up.
  const inner = { maxWidth: width.maxWidth - 40 };
  const pull = async () => { setRefreshing(true); await onRefresh?.(); setRefreshing(false); };
  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.top, { paddingTop: inset.top + 10 }]}>
        {(title || back) && <View style={[s.bar, inner]}>
          {back && <IconButton icon="arrow-left" label="Go back" onPress={goBack} />}
          <View style={{ flex: 1 }}>{title && <Title lines={2}>{title}</Title>}</View>
          {right}
        </View>}
      </View>
      {scroll
        ? <ScrollView style={{ flex: 1 }} contentContainerStyle={[s.content, width, { paddingBottom: 32 + (footer ? 0 : inset.bottom) }]} keyboardShouldPersistTaps="handled"
            refreshControl={onRefresh && Platform.OS !== 'web' ? <RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={color.brand} colors={[color.brand]} /> : undefined}>{children}</ScrollView>
        : <View style={{ flex: 1 }}>{children}</View>}
      {footer && <View style={[s.footer, { paddingBottom: inset.bottom + 14 }]}><View style={[{ width: '100%', gap: 10 }, inner]}>{footer}</View></View>}
    </KeyboardAvoidingView>
  );
}

export function Button({ label, onPress, kind = 'primary', icon, busy, disabled, small, style }: {
  label: string; onPress: () => unknown; kind?: 'primary' | 'dark' | 'plain' | 'danger'; icon?: IconName; busy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const [working, setWorking] = useState(false);
  const wait = busy || working;
  const fg = kind === 'plain' ? color.ink : kind === 'danger' ? color.brandDark : color.white;
  const bg = { primary: color.brand, dark: color.ink, plain: color.card, danger: color.brandSoft }[kind];
  // Ignores a second tap while the first is still being handled.
  const press = async () => { if (wait) return; setWorking(true); try { await onPress(); } finally { setWorking(false); } };
  return (
    <Pressable role="button" aria-label={label} aria-disabled={disabled || wait} aria-busy={wait} disabled={disabled || wait} onPress={press}
      style={({ pressed }) => [s.button, small && s.buttonSmall, { backgroundColor: bg, borderColor: kind === 'plain' ? color.line : bg, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {wait ? <ActivityIndicator size="small" color={fg} /> : icon && <Icon name={icon} size={small ? 16 : 19} tint={fg} />}
      <Text style={{ fontFamily: font.bold, fontSize: small ? 14 : 16, color: fg }}>{label}</Text>
    </Pressable>
  );
}

export const IconButton = ({ icon, label, onPress, dot }: { icon: IconName; label: string; onPress: () => void; dot?: boolean }) => (
  <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [s.iconButton, { opacity: pressed ? 0.6 : 1 }]}>
    <Icon name={icon} />{dot && <View style={s.dot} />}
  </Pressable>
);

export function Field({ label, labelTint, hint, error, secure, style, ...input }: TextInputProps & { label: string; labelTint?: string; hint?: string; error?: string; secure?: boolean }) {
  const [focus, setFocus] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={{ gap: 6 }}>
      <Strong tint={labelTint} style={{ fontSize: 15 }}>{label}</Strong>
      <View style={[s.input, input.multiline && { height: 104, alignItems: 'stretch' }, { borderColor: error ? color.brand : focus ? color.ink : color.field }]}>
        <TextInput aria-label={label} placeholderTextColor={color.muted} secureTextEntry={secure && hidden} {...input}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={[s.inputText, input.multiline && { paddingVertical: 12, textAlignVertical: 'top' }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), style]} />
        {secure && <Pressable role="button" aria-label={hidden ? 'Show password' : 'Hide password'} onPress={() => setHidden(!hidden)} hitSlop={8} style={{ padding: 12 }}><Icon name={hidden ? 'eye' : 'eye-off'} tint={color.muted} /></Pressable>}
      </View>
      {error ? <Small tint={color.brandDark}>{error}</Small> : hint ? <Small>{hint}</Small> : null}
    </View>
  );
}

export const Card = ({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) => (onPress
  ? <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [s.card, style, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}>{children}</Pressable>
  : <View style={[s.card, style]}>{children}</View>);

export const Tag = ({ label, tone = 'plain', icon }: { label: string; tone?: 'plain' | 'brand' | 'ready' | 'warn' | 'solid'; icon?: IconName }) => {
  const [bg, fg] = { plain: [color.wash, color.body], brand: [color.brandSoft, color.brandDark], ready: [color.readySoft, color.ready], warn: [color.warnSoft, color.warn], solid: [color.brand, color.white] }[tone];
  return <View style={[s.tag, { backgroundColor: bg }]}>{icon && <Icon name={icon} size={13} tint={fg} />}<Text style={{ fontFamily: font.bold, fontSize: 13, color: fg }}>{label}</Text></View>;
};

export const Row = ({ children, gap = 10, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) =>
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;

export function Segments<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View role="tablist" style={s.segments}>
      {options.map((option) => {
        const on = option.value === value;
        return <Pressable key={option.value} role="tab" aria-selected={on} onPress={() => onChange(option.value)} style={[s.segment, on && s.segmentOn]}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? color.ink : color.muted }}>{option.label}</Text></Pressable>;
      })}
    </View>
  );
}

export function Chips<T extends string | number>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; label: string }) {
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((option) => {
        const on = option.value === value;
        return <Pressable key={option.value} role="radio" aria-checked={on} onPress={() => onChange(option.value)} style={[s.chip, on && { backgroundColor: color.ink, borderColor: color.ink }]}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: on ? color.white : color.body }}>{option.label}</Text></Pressable>;
      })}
    </View>
  );
}

export const Empty = ({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: ReactNode }) => (
  <Rise style={s.empty}><View style={s.emptyIcon}><Icon name={icon} size={24} tint={color.brand} /></View><Heading center>{title}</Heading><Body center style={{ maxWidth: 380 }}>{text}</Body>{action}</Rise>
);

/** What to show while a screen has no data yet: a spinner, or the error with a way to retry. */
export const Pending = ({ error, retry }: { error?: ApiError; retry: () => unknown }) => (error
  ? <Empty icon={error.status ? 'alert-circle' : 'wifi-off'} title={error.status === 404 ? 'Not available' : 'Could not load this'} text={error.message} action={<Button small kind="plain" icon="refresh-cw" label="Try again" onPress={retry} />} />
  : <View style={{ padding: 48 }}><ActivityIndicator color={color.brand} aria-label="Loading" /></View>);

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  top: { paddingHorizontal: 20, alignItems: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', minHeight: 48, marginBottom: 10 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, gap: 16, flexGrow: 1 },
  footer: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 14, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.card },
  button: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 20, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { minHeight: 44, paddingHorizontal: 15, borderRadius: 12 },
  iconButton: { width: 46, height: 46, borderRadius: 14, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: color.brand, borderWidth: 2, borderColor: color.card },
  input: { height: 52, borderWidth: 1.5, borderRadius: 14, backgroundColor: color.card, flexDirection: 'row', alignItems: 'center' },
  inputText: { flex: 1, alignSelf: 'stretch', paddingHorizontal: 14, fontFamily: font.medium, fontSize: 16, color: color.ink, minWidth: 0 },
  card: { backgroundColor: color.card, borderRadius: 20, padding: 18, ...shadow },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, alignSelf: 'flex-start' },
  segments: { flexDirection: 'row', backgroundColor: color.wash, borderRadius: 14, padding: 4 },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 11, paddingHorizontal: 8 },
  segmentOn: { backgroundColor: color.card, ...shadow },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: color.line, backgroundColor: color.card, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: color.brandSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
