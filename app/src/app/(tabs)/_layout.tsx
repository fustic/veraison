import { Tabs } from 'expo-router';
import { GrapesIcon, MapIcon, StudyIcon, TasteIcon, TodayIcon } from '../../TabIcons';
import { useReminderRefresh } from '../../exam';
import { colors, fonts } from '../../theme';

export default function TabsLayout() {
  useReminderRefresh();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.wine,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: TodayIcon }} />
      <Tabs.Screen name="grapes" options={{ title: 'Grapes', tabBarIcon: GrapesIcon }} />
      <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: MapIcon }} />
      <Tabs.Screen name="notes" options={{ title: 'Taste', tabBarIcon: TasteIcon }} />
      <Tabs.Screen name="study" options={{ title: 'Study', tabBarIcon: StudyIcon }} />
    </Tabs>
  );
}
