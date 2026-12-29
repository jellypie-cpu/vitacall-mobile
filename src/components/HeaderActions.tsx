import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { useConfirmStore } from '../store/confirmStore';
import { useToastStore } from '../store/toastStore';
import { AppStackParamList } from '../types/navigation';
import { NotificationBell } from './NotificationBell';
import { COLORS } from '../constants/theme';

export function HeaderActions() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const resetRequests = useRequestStore((s) => s.reset);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);

  const initials = (user?.name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleOpenProfile = () => {
    setMenuOpen(false);
    navigation.navigate('Profile');
  };

  const handleLogout = () => {
    setMenuOpen(false);
    useConfirmStore.getState().openConfirm({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out of VitaCall?',
      cancelLabel: 'Stay Signed In',
      confirmLabel: 'Sign Out',
      tone: 'danger',
      onConfirm: async () => {
        resetRequests();
        await logout();
        useToastStore
          .getState()
          .showPopup('Signed Out', 'You have been signed out of VitaCall.', 'info');
      },
    });
  };

  return (
    <View style={styles.row}>
      <NotificationBell />
      <Pressable
        style={({ pressed }) => [styles.avatarBtn, pressed && styles.pressed]}
        onPress={() => setMenuOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Account menu"
        testID="header-profile-button"
      >
        {user?.avatarUri ? (
          <Image source={{ uri: user.avatarUri }} style={styles.avatarImg} />
        ) : (
          <Text style={styles.avatarText}>{initials || 'VC'}</Text>
        )}
      </Pressable>

      <Modal
        transparent
        visible={menuOpen}
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
          <View
            style={[
              styles.dropdown,
              { marginTop: Math.max(insets.top, 14) + 50 },
            ]}
            testID="account-dropdown-menu"
          >
            <View style={styles.userHeader}>
              <Text style={styles.userName} numberOfLines={1}>
                {user?.name ?? 'User'}
              </Text>
              <Text style={styles.userEmail} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              onPress={handleOpenProfile}
              testID="account-menu-profile"
            >
              <Ionicons name="person-outline" size={18} color={COLORS.navy} />
              <Text style={styles.menuText}>Profile</Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              onPress={handleLogout}
              testID="account-menu-logout"
            >
              <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
              <Text style={[styles.menuText, styles.logoutText]}>Sign Out</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    paddingVertical: 4,
    borderRadius: 999,
    marginRight: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarText: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    alignItems: 'flex-end',
    paddingRight: 16,
  },
  dropdown: {
    width: 220,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  userHeader: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 2,
  },
  userName: { fontSize: 14, fontWeight: '800', color: COLORS.navy },
  userEmail: { fontSize: 11, color: COLORS.textMuted },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuItemPressed: {
    backgroundColor: '#F8FAFC',
  },
  menuText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy,
  },
  logoutText: {
    color: COLORS.danger,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 12,
  },
});
