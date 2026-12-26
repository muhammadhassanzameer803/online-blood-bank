import { useEffect, useId } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';
import { color, font } from '@/lib/theme';

const DROP = 'M38 8C38 8 12 38 12 57A26 26 0 0 0 64 57C64 38 38 8 38 8Z';
const PIN = 'M62 92C62 92 36 62 36 43A26 26 0 0 1 88 43C88 62 62 92 62 92Z';

/** A drop of blood that meets a map pin: the donor and the place that needs them. */
export function Mark({ size = 40, light }: { size?: number; light?: boolean }) {
  // Each copy needs its own id: a browser ignores a clip that belongs to a hidden screen.
  const id = `drop${useId().replace(/\W/g, '')}`;
  return <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
    <Defs><ClipPath id={id}><Path d={DROP} /></ClipPath></Defs>
    <Path d={DROP} fill={light ? color.white : color.brand} /><Path d={PIN} fill={color.ink} /><Path d={PIN} clipPath={`url(#${id})`} fill={color.blush} />
  </Svg>;
}
export const Logo = ({ light, size = 36 }: { light?: boolean; size?: number }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Mark size={size} light={light} />
    <Text style={{ fontFamily: font.display, fontSize: size * 0.58, letterSpacing: -0.4, color: light ? color.white : color.ink }}>BloodConnect</Text></View>
);

/** The opening moment: the drop falls, the pin lands beside it, and a ripple spreads from where they meet. */
export function LogoLanding({ size = 180 }: { size?: number }) {
  const still = useReducedMotion();
  const drop = useSharedValue(still ? 1 : 0); const pin = useSharedValue(still ? 1 : 0); const ring = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    drop.value = withTiming(1, { duration: 620, easing: Easing.bezier(0.3, 0, 0.3, 1) });
    pin.value = withDelay(430, withTiming(1, { duration: 520, easing: Easing.out(Easing.back(1.7)) }));
    ring.value = withDelay(950, withRepeat(withSequence(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 })), 3));
  }, [still, drop, pin, ring]);
  const dropStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, drop.value * 3), transform: [{ translateY: (drop.value - 1) * size * 0.9 }] }));
  const pinStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pin.value * 2), transform: [{ translateY: (1 - pin.value) * size * -0.35 }] }));
  const overlap = useAnimatedStyle(() => ({ opacity: Math.max(0, pin.value * 4 - 3) }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value ? 0.45 * (1 - ring.value) : 0, transform: [{ scale: 0.55 + ring.value * 0.85 }] }));
  const layer = { position: 'absolute' as const, width: size, height: size };
  const svg = { width: size, height: size, viewBox: '0 0 100 100' };
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <Animated.View style={[layer, { borderRadius: size, borderWidth: 2, borderColor: color.white }, ringStyle]} />
      <Animated.View style={[layer, dropStyle]}><Svg {...svg}><Path d={DROP} fill={color.white} /></Svg></Animated.View>
      <Animated.View style={[layer, pinStyle]}><Svg {...svg}><Path d={PIN} fill={color.ink} /></Svg></Animated.View>
      <Animated.View style={[layer, overlap]}><Svg {...svg}><Defs><ClipPath id="meet"><Path d={DROP} /></ClipPath></Defs><Path d={PIN} clipPath="url(#meet)" fill={color.blush} /></Svg></Animated.View>
    </View>
  );
}
