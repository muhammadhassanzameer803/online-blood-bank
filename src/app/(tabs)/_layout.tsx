import { Tabs } from 'expo-router/js-tabs';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/ui';
import { useSession } from '@/lib/session';
import { color, font, WIDE } from '@/lib/theme';

const TABS: [string, string, IconName][] = [['index', 'Home', 'home'], ['find', 'Find', 'map'], ['requests', 'Requests', 'droplet'], ['chats', 'Chats', 'message-circle'], ['profile', 'Profile', 'user']];

export default function TabLayout() {
  const { counts } = useSession();
  const wide = useWindowDimensions().width >= WIDE;
  const inset = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarPosition: wide ? 'left' : 'bottom', tabBarVariant: wide ? 'material' : 'uikit', tabBarLabelPosition: 'below-icon',
      tabBarActiveTintColor: color.brandDark, tabBarInactiveTintColor: color.muted, tabBarActiveBackgroundColor: 'transparent',
      tabBarLabelStyle: { fontFamily: font.bold, fontSize: 12 }, tabBarBadgeStyle: { backgroundColor: color.brand, color: color.white, fontFamily: font.bold, fontSize: 11 },
      tabBarStyle: { backgroundColor: color.card, borderColor: color.line, ...(wide ? { width: 104, paddingTop: 18 } : { height: 66 + inset.bottom, paddingTop: 6 }) },
      sceneStyle: { backgroundColor: color.paper },
    }}>
      {TABS.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{
        title, tabBarBadge: name === 'chats' && counts.messages ? counts.messages : undefined,
        tabBarIcon: ({ focused }) => <View style={{ width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? color.brandSoft : 'transparent' }}><Icon name={icon} size={21} tint={focused ? color.brandDark : color.muted} /></View>,
      }} />)}
    </Tabs>
  );
}
