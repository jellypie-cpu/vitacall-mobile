import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRequestStore } from '../store/requestStore';
import { AppStackParamList } from '../types/navigation';
import { LocalNotification } from '../types/models';
import { COLORS } from '../constants/theme';

export function NotificationBell() {
  const notifications = useRequestStore((s) => s.notifications);
  const dismissNotification = useRequestStore((s) => s.dismissNotification);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const unreadCount = notifications.length;

  const handleMarkAllRead = async () => {
    await Promise.all(notifications.map((n) => dismissNotification(n.id)));
  };

  const handleNotificationPress = (n: LocalNotification) => {
    setOpen(false);
    void dismissNotification(n.id);

    if (n.requestId) {
      navigation.navigate('MainTabs', {
        screen: 'Dashboard',
        params: { screen: 'RequestDetail', params: { requestId: n.requestId } },
      });
      return;
    }
    if (n.actionType === 'cor_review') {
      navigation.navigate('MainTabs', { screen: 'AdminCorTab' });
      return;
    }
    if (n.actionType === 'cor_status') {
      navigation.navigate('MainTabs', { screen: 'RequestCheckup' });
    }
  };

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.bellBtn, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        testID="header-notification-bell"
      >
        <Ionicons
          name={unreadCount > 0 ? 'notifications' : 'notifications-outline'}
          size={19}
          color="#FFFFFF"
        />
        {unreadCount > 0 ? (
          <View style={styles.badge} testID="header-notification-badge">
            <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        ) : null}
      </Pressable>

      <Modal
        transparent
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.sheet,
              { marginTop: Math.max(insets.top, 16) + 48 },
            ]}
          >
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <Ionicons name="notifications" size={18} color={COLORS.navy} />
                <Text style={styles.sheetTitle}>Notifications ({unreadCount})</Text>
              </View>
              <View style={styles.sheetActions}>
                {unreadCount > 0 ? (
                  <Pressable onPress={() => void handleMarkAllRead()}>
                    <Text style={styles.clearText}>Clear all</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                  <Ionicons name="close" size={20} color={COLORS.textMuted} />
                </Pressable>
              </View>
            </View>

            {unreadCount === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="checkmark-done-circle-outline" size={34} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>You&apos;re all caught up</Text>
                <Text style={styles.emptySub}>
                  New checkup requests, dispatches, and signed certificates will appear here.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
                {notifications.map((n) => (
                  <Pressable
                    key={n.id}
                    style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
                    onPress={() => handleNotificationPress(n)}
                    accessibilityRole="button"
                  >
                    <View style={styles.itemDot} />
                    <View style={styles.itemContent}>
                      <Text style={styles.itemTitle}>{n.title}</Text>
                      <Text style={styles.itemMsg}>{n.message}</Text>
                      <Text style={styles.itemTime}>
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • Tap to open
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.info} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pressed: { opacity: 0.8 },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.38)',
    paddingHorizontal: 16,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    maxHeight: '65%',
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  sheetActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clearText: { fontSize: 12, fontWeight: '700', color: COLORS.info },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', lineHeight: 18 },
  list: { marginTop: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    marginBottom: 6,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  itemPressed: {
    backgroundColor: COLORS.infoSoft,
  },
  itemDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.info,
    marginTop: 5,
  },
  itemContent: { flex: 1, gap: 2 },
  itemTitle: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  itemMsg: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  itemTime: { fontSize: 10, color: COLORS.textMuted, marginTop: 2 },
});
