import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { donorsFor, GROUPS } from '@/lib/blood';
import { color, font } from '@/lib/theme';

/** A blood group written inside a drop. `pulse` draws attention to a critical need. */
export function Drop({ group, size = 56, tint = color.brand, pulse }: { group: string; size?: number; tint?: string; pulse?: boolean }) {
  const still = useReducedMotion();
  const wave = useSharedValue(0);
  useEffect(() => { if (pulse && !still) wave.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }), -1); }, [pulse, still, wave]);
  const style = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - wave.value), transform: [{ scale: 0.8 + wave.value * 0.5 }] }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} role="img" aria-label={`Blood group ${group}`}>
      {pulse && !still && <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: tint }, style]} />}
      <Svg width={size} height={size} viewBox="0 0 56 56" style={{ position: 'absolute' }}><Path d="M28 2C28 2 8 23 8 35a20 19 0 0 0 40 0C48 23 28 2 28 2Z" fill={tint} /></Svg>
      <Text style={{ fontFamily: font.display, fontSize: size * (group.length > 2 ? 0.26 : 0.31), color: color.white, marginTop: size * 0.2 }}>{group}</Text>
    </View>
  );
}

/** Eight groups to choose from. With `showDonors`, the groups that can give to the chosen one light up. */
export function GroupPicker({ value, onChange, showDonors, label = 'Blood group' }: { value: string; onChange: (group: string) => void; showDonors?: boolean; label?: string }) {
  const donors = showDonors && value ? donorsFor(value) : [];
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {GROUPS.map((group) => {
        const on = group === value; const gives = donors.includes(group);
        return (
          <Pressable key={group} role="radio" aria-checked={on} aria-label={gives && !on ? `${group}, can give` : group} onPress={() => onChange(group)} style={{ width: '22.6%', flexGrow: 1 }}>
            <Animated.View style={{ height: 52, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.brand : gives ? color.brandSoft : color.card, borderColor: on ? color.brand : gives ? color.blush : color.line, transitionProperty: ['backgroundColor', 'borderColor'], transitionDuration: 200 }}>
              <Text style={{ fontFamily: font.display, fontSize: 18, color: on ? color.white : gives ? color.brandDark : color.ink }}>{group}</Text>
            </Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}
