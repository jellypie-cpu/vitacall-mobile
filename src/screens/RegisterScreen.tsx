import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useToastStore } from '../store/toastStore';
import { validateEmail, validatePassword } from '../utils/validators';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [courseAndYear, setCourseAndYear] = useState('');
  const [phone, setPhone] = useState('');
  const [boardingHouse, setBoardingHouse] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const register = useAuthStore((s) => s.register);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const serverError = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const handleRegister = async () => {
    clearError();
    if (!name.trim() || !studentId.trim() || !boardingHouse.trim() || !address.trim()) {
      setFieldError('Please fill in your name, student ID, boarding house, and address.');
      return;
    }
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setFieldError(emailCheck.error ?? 'Invalid email');
      return;
    }
    const passCheck = validatePassword(password, 8);
    if (!passCheck.valid) {
      setFieldError(passCheck.error ?? 'Password must be at least 8 characters.');
      return;
    }
    if (!privacyConsent) {
      setFieldError('You must agree to the Data Privacy Act (RA 10173) consent.');
      return;
    }
    setFieldError(null);
    try {
      await register({
        name: name.trim(),
        studentId: studentId.trim(),
        email: email.trim(),
        password,
        courseAndYear: courseAndYear.trim() || 'BSIT',
        phone: phone.trim(),
        boardingHouse: boardingHouse.trim(),
        address: address.trim(),
        landmark: landmark.trim(),
        privacyConsent,
      });
      useToastStore
        .getState()
        .showPopup('Account Created', `Welcome to VitaCall, ${name.trim()}!`, 'success');
    } catch {
      // Handled via store error
    }
  };

  const displayError = fieldError || serverError;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Boarding Student Registration</Text>
        <Text style={styles.subtitle}>
          Create your profile with your Villanueva boarding house details.
        </Text>

        {displayError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{displayError}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Juan Dela Cruz"
          placeholderTextColor={COLORS.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>USTP Student ID *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 2024-30123"
          placeholderTextColor={COLORS.textMuted}
          value={studentId}
          onChangeText={setStudentId}
        />

        <Text style={styles.label}>USTP Email Address *</Text>
        <TextInput
          style={styles.input}
          placeholder="your.name@ustp.edu.ph"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          value={email}
          onChangeText={setEmail}
        />

        <Text style={styles.label}>Password (min. 8 chars) *</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Create a strong password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <Pressable
            style={styles.toggleBtn}
            onPress={() => setShowPassword((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Course &amp; Year</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. BSIT - 3rd Year"
          placeholderTextColor={COLORS.textMuted}
          value={courseAndYear}
          onChangeText={setCourseAndYear}
        />

        <Text style={styles.label}>Contact Phone</Text>
        <TextInput
          style={styles.input}
          placeholder="+63 9XX XXX XXXX"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

        <Text style={styles.label}>Boarding House / Dormitory &amp; Room # *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Sunrise Boarding House, Room 4"
          placeholderTextColor={COLORS.textMuted}
          value={boardingHouse}
          onChangeText={setBoardingHouse}
        />

        <Text style={styles.label}>Complete Address (Villanueva) *</Text>
        <TextInput
          style={styles.input}
          placeholder="Purok / Street, Barangay, Villanueva"
          placeholderTextColor={COLORS.textMuted}
          value={address}
          onChangeText={setAddress}
        />

        <Text style={styles.label}>Landmarks / Gate Directions</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Blue gate beside sari-sari store"
          placeholderTextColor={COLORS.textMuted}
          value={landmark}
          onChangeText={setLandmark}
        />

        <View style={styles.consentRow}>
          <Switch value={privacyConsent} onValueChange={setPrivacyConsent} />
          <Text style={styles.consentText}>
            Data Privacy Consent (RA 10173): I consent to the encrypted processing of my personal
            and health checkup data by USTP Villanueva Health Center.
          </Text>
        </View>

        <Pressable
          style={[styles.primaryBtn, isSubmitting && styles.disabled]}
          onPress={handleRegister}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Create Student Account</Text>
          )}
        </Pressable>

        <Pressable style={styles.backLink} onPress={() => navigation.goBack()}>
          <Text style={styles.linkText}>Already have an account? Sign In</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: {
    padding: 20,
    backgroundColor: COLORS.bg,
    gap: 8,
    paddingBottom: 36,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 6 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  toggleText: {
    color: COLORS.info,
    fontSize: 13,
    fontWeight: '700',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.infoSoft,
    padding: 12,
    borderRadius: 10,
    marginVertical: 6,
  },
  consentText: { flex: 1, fontSize: 12, color: COLORS.navy, lineHeight: 17 },
  errorBox: { backgroundColor: COLORS.dangerSoft, padding: 12, borderRadius: 10 },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  primaryBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  disabled: { opacity: 0.65 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  backLink: { alignItems: 'center', paddingVertical: 10 },
  linkText: { color: COLORS.info, fontWeight: '600', fontSize: 14 },
});
