import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { useToastStore } from '../store/toastStore';
import { useConfirmStore } from '../store/confirmStore';
import { COLORS } from '../constants/theme';

export function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const logout = useAuthStore((s) => s.logout);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const resetRequests = useRequestStore((s) => s.reset);

  const [phone, setPhone] = useState(user?.phone ?? '');
  const [boardingHouse, setBoardingHouse] = useState(user?.boardingHouse ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [landmark, setLandmark] = useState(user?.landmark ?? '');

  const handleSave = async () => {
    try {
      await updateProfile({
        phone: phone.trim(),
        boardingHouse: boardingHouse.trim(),
        address: address.trim(),
        landmark: landmark.trim(),
      });
      useToastStore
        .getState()
        .showPopup('Profile Saved', 'Your boarding student profile has been updated.', 'success');
    } catch (err: unknown) {
      useToastStore
        .getState()
        .showPopup(
          'Update Failed',
          err instanceof Error ? err.message : 'Could not save profile.',
          'danger'
        );
    }
  };

  const performLogout = async () => {
    resetRequests();
    await logout();
    useToastStore.getState().showPopup('Signed Out', 'You have been signed out of VitaCall.', 'info');
  };

  const handleLogout = () => {
    useConfirmStore.getState().openConfirm({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out of VitaCall?',
      cancelLabel: 'Stay Signed In',
      confirmLabel: 'Sign Out',
      tone: 'danger',
      onConfirm: () => void performLogout(),
    });
  };

  const initials = (user?.name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'VC'}</Text>
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.name}>{user?.name ?? 'User'}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            <View style={styles.rolePill}>
              <Text style={styles.role}>
                {user?.role?.toUpperCase()}
                {user?.studentId
                  ? ` • ID: ${user.studentId}`
                  : user?.licenseNumber
                  ? ` • ${user.licenseNumber}`
                  : ''}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.sectionTitle}>Boarding House &amp; Contact Details</Text>

        <Text style={styles.label}>Phone Number</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

        <Text style={styles.label}>Boarding House / Room #</Text>
        <TextInput style={styles.input} value={boardingHouse} onChangeText={setBoardingHouse} />

        <Text style={styles.label}>Complete Address</Text>
        <TextInput style={styles.input} value={address} onChangeText={setAddress} />

        <Text style={styles.label}>Landmark</Text>
        <TextInput style={styles.input} value={landmark} onChangeText={setLandmark} />

        <Pressable
          style={[styles.saveBtn, isSubmitting && styles.disabled]}
          onPress={() => void handleSave()}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveText}>Save Changes</Text>
          )}
        </Pressable>
      </View>

      <Pressable style={styles.logoutBtn} onPress={handleLogout} testID="profile-logout-button">
        <Text style={styles.logoutText}>Sign Out</Text>
      </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, backgroundColor: COLORS.bg, gap: 14, paddingBottom: 36 },
  headerCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 19, fontWeight: '800', color: COLORS.navy },
  headerInfo: { flex: 1, gap: 3 },
  name: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  email: { fontSize: 13, color: '#CBD5E1' },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 4,
  },
  role: { fontSize: 11, color: COLORS.gold, fontWeight: '700' },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  saveBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  disabled: { opacity: 0.65 },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  logoutBtn: {
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  logoutText: { color: COLORS.danger, fontWeight: '800', fontSize: 14 },
});
