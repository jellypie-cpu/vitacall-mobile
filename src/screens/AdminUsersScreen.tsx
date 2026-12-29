import { useEffect, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { createUserByAdmin, fetchAllUsers } from '../services/authService';
import { useToastStore } from '../store/toastStore';
import { useConfirmStore } from '../store/confirmStore';
import { User, UserRole } from '../types/models';
import { validateEmail, validatePassword } from '../utils/validators';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS } from '../constants/theme';

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'requester', label: 'Student' },
  { value: 'personnel', label: 'Nurse' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'admin', label: 'Admin' },
];

function getRoleTone(role: UserRole): 'info' | 'success' | 'warning' | 'neutral' {
  if (role === 'doctor') return 'success';
  if (role === 'personnel') return 'info';
  if (role === 'admin') return 'warning';
  return 'neutral';
}

function getRoleLabel(role: UserRole): string {
  if (role === 'requester') return 'Student';
  if (role === 'personnel') return 'Nurse';
  if (role === 'doctor') return 'Doctor';
  return 'Admin';
}

export function AdminUsersScreen() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Form state
  const [role, setRole] = useState<UserRole>('requester');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [boardingHouse, setBoardingHouse] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const list = await fetchAllUsers();
      setUsers(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const handleCreateUser = () => {
    if (!name.trim()) {
      setError('Full name is required.');
      return;
    }
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setError(emailCheck.error ?? 'Invalid email.');
      return;
    }
    const passCheck = validatePassword(password, 8);
    if (!passCheck.valid) {
      setError(passCheck.error ?? 'Password must be at least 8 characters.');
      return;
    }
    if (role === 'requester' && !studentId.trim()) {
      setError('Student ID is required for boarding student accounts.');
      return;
    }
    setError(null);

    useConfirmStore.getState().openConfirm({
      title: `Add ${getRoleLabel(role)} Account`,
      message: `Create a new ${getRoleLabel(role).toLowerCase()} account for ${name.trim()} (${email.trim()})?`,
      cancelLabel: 'Cancel',
      confirmLabel: 'Create User',
      tone: 'primary',
      onConfirm: async () => {
        setSubmitting(true);
        try {
          const created = await createUserByAdmin({
            name,
            email,
            password,
            role,
            studentId: role === 'requester' ? studentId : undefined,
            boardingHouse:
              role === 'requester'
                ? boardingHouse || 'USTP Villanueva Boarding House'
                : 'USTP Villanueva Health Center',
            licenseNumber: role === 'personnel' || role === 'doctor' ? licenseNumber : undefined,
            title:
              role !== 'requester'
                ? title ||
                  (role === 'personnel'
                    ? 'Campus Health Nurse'
                    : role === 'doctor'
                    ? 'Campus Physician'
                    : 'Health Center Administrator')
                : undefined,
            phone,
          });
          setUsers((prev) => [created, ...prev]);
          setName('');
          setEmail('');
          setPassword('');
          setStudentId('');
          setBoardingHouse('');
          setLicenseNumber('');
          setTitle('');
          setPhone('');
          setShowCreateForm(false);
          useToastStore
            .getState()
            .showPopup(
              'User Added',
              `${created.name} (${getRoleLabel(created.role)}) can now sign in.`,
              'success'
            );
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Could not create user.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  const filteredUsers =
    roleFilter === 'all' ? users : users.filter((u) => u.role === roleFilter);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {showCreateForm ? (
          <View style={styles.bentoCard}>
            <View style={styles.cardHeader}>
              <View style={styles.iconBadge}>
                <Ionicons name="person-add" size={18} color={COLORS.navy} />
              </View>
              <View style={styles.headerTextCol}>
                <Text style={styles.cardTitle}>Add New Account</Text>
                <Text style={styles.cardSubtitle}>
                  Create a Student, Nurse, Doctor, or Admin account in Supabase.
                </Text>
              </View>
              <Pressable
                style={styles.closeFormBtn}
                onPress={() => {
                  setShowCreateForm(false);
                  setError(null);
                }}
              >
                <Ionicons name="close" size={18} color={COLORS.textMuted} />
              </Pressable>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Account Role *</Text>
            <View style={styles.roleRow}>
              {ROLE_OPTIONS.map((opt) => {
                const active = role === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => setRole(opt.value)}
                    testID={`admin-role-${opt.value}`}
                  >
                    <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              placeholder={
                role === 'requester'
                  ? 'e.g. Juan Dela Cruz'
                  : role === 'personnel'
                  ? 'e.g. Nurse Ana Reyes, RN'
                  : role === 'doctor'
                  ? 'e.g. Dr. Roberto Santos, MD'
                  : 'e.g. Mr. Franz Cruz'
              }
              placeholderTextColor={COLORS.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>USTP Email *</Text>
            <TextInput
              style={styles.input}
              placeholder={
                role === 'requester'
                  ? 'juan.delacruz@ustp.edu.ph'
                  : role === 'personnel'
                  ? 'nurse.reyes@ustp.edu.ph'
                  : role === 'doctor'
                  ? 'dr.santos@ustp.edu.ph'
                  : 'admin.cruz@ustp.edu.ph'
              }
              placeholderTextColor={COLORS.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.label}>Initial Password (min. 8 chars) *</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable
                style={styles.toggleBtn}
                onPress={() => setShowPassword((v) => !v)}
              >
                <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>

            {role === 'requester' ? (
              <>
                <Text style={styles.label}>USTP Student ID *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 2025-30111"
                  placeholderTextColor={COLORS.textMuted}
                  value={studentId}
                  onChangeText={setStudentId}
                />
                <Text style={styles.label}>Boarding House &amp; Room #</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Villa Rosa Rm 6"
                  placeholderTextColor={COLORS.textMuted}
                  value={boardingHouse}
                  onChangeText={setBoardingHouse}
                />
              </>
            ) : (
              <>
                {role === 'personnel' || role === 'doctor' ? (
                  <>
                    <Text style={styles.label}>PRC License Number</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. PRC-RN-102938"
                      placeholderTextColor={COLORS.textMuted}
                      value={licenseNumber}
                      onChangeText={setLicenseNumber}
                    />
                  </>
                ) : null}
                <Text style={styles.label}>Position / Title</Text>
                <TextInput
                  style={styles.input}
                  placeholder={
                    role === 'personnel'
                      ? 'Campus Health Nurse'
                      : role === 'doctor'
                      ? 'Campus Physician'
                      : 'Health Center Administrator'
                  }
                  placeholderTextColor={COLORS.textMuted}
                  value={title}
                  onChangeText={setTitle}
                />
              </>
            )}

            <Text style={styles.label}>Contact Phone</Text>
            <TextInput
              style={styles.input}
              placeholder="+63 9XX XXX XXXX"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />

            <View style={styles.formActionRow}>
              <Pressable
                style={styles.cancelFormBtn}
                onPress={() => {
                  setShowCreateForm(false);
                  setError(null);
                }}
                disabled={submitting}
              >
                <Text style={styles.cancelFormText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, { flex: 1.5, marginTop: 0 }, submitting && styles.disabled]}
                onPress={handleCreateUser}
                disabled={submitting}
                testID="admin-create-user-button"
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Create {getRoleLabel(role)}</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.listHeader}>
              <View style={styles.topActionBar}>
                <Text style={styles.sectionTitle}>
                  Registered Accounts ({filteredUsers.length})
                </Text>
                <Pressable
                  style={styles.addAccountBtn}
                  onPress={() => {
                    setError(null);
                    setShowCreateForm(true);
                  }}
                  testID="admin-open-create-user-button"
                >
                  <Ionicons name="person-add" size={14} color={COLORS.gold} />
                  <Text style={styles.addAccountBtnText}>Add New Account</Text>
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {(
                  [
                    ['all', 'All'],
                    ['requester', 'Students'],
                    ['personnel', 'Nurses'],
                    ['doctor', 'Doctors'],
                    ['admin', 'Admins'],
                  ] as const
                ).map(([key, label]) => {
                  const active = roleFilter === key;
                  return (
                    <Pressable
                      key={key}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                      onPress={() => setRoleFilter(key)}
                    >
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {loading ? (
              <ActivityIndicator color={COLORS.navy} style={{ marginVertical: 20 }} />
            ) : filteredUsers.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="people-outline" size={30} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>No accounts found for this filter.</Text>
              </View>
            ) : (
              filteredUsers.map((u) => (
                <View key={u.id} style={styles.userCard}>
                  <View style={styles.userTop}>
                    <Text style={styles.userName}>{u.name}</Text>
                    <StatusBadge label={getRoleLabel(u.role)} tone={getRoleTone(u.role)} />
                  </View>
                  <Text style={styles.userMeta}>{u.email}</Text>
                  {u.studentId ? <Text style={styles.userMeta}>Student ID: {u.studentId}</Text> : null}
                  {u.licenseNumber ? (
                    <Text style={styles.userMeta}>PRC License: {u.licenseNumber}</Text>
                  ) : null}
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  bentoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: { flex: 1, gap: 2 },
  closeFormBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  addAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addAccountBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  formActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  cancelFormBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelFormText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.navy },
  cardSubtitle: { fontSize: 12, color: COLORS.textMuted, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  roleChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  roleChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  roleChipTextActive: { color: '#FFFFFF' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  toggleBtn: { paddingHorizontal: 13, paddingVertical: 10 },
  toggleText: { color: COLORS.info, fontSize: 13, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  disabled: { opacity: 0.65 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  errorBox: { backgroundColor: COLORS.dangerSoft, padding: 10, borderRadius: 10 },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  listHeader: { gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.navy },
  filterRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  filterText: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  filterTextActive: { color: '#FFFFFF' },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  userName: { fontSize: 15, fontWeight: '700', color: COLORS.text, flex: 1 },
  userMeta: { fontSize: 12, color: COLORS.textMuted },
  corRow: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    gap: 6,
  },
  corActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  viewPdfBtn: {
    flex: 1,
    backgroundColor: COLORS.infoSoft,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  viewPdfText: { color: COLORS.info, fontSize: 12, fontWeight: '700' },
  approveBtn: {
    flex: 1,
    backgroundColor: COLORS.success,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  approveText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  rejectBtn: {
    flex: 1,
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  rejectText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
});
