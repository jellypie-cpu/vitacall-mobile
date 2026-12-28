import { useState } from 'react';
import {
  ActivityIndicator,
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
import { validateEmail, validatePassword } from '../utils/validators';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    } catch {
      // Handled via store error
    }
  };

  const displayError = fieldError || serverError;

  return (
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

      <TextInput style={styles.input} placeholder="Full Name *" value={name} onChangeText={setName} />
      <TextInput
        style={styles.input}
        placeholder="USTP Student ID (e.g. 2024-30123) *"
        value={studentId}
        onChangeText={setStudentId}
      />
      <TextInput
        style={styles.input}
        placeholder="USTP Email *"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password (min. 8 chars) *"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <TextInput
        style={styles.input}
        placeholder="Course & Year (e.g. BSIT - 3rd Year)"
        value={courseAndYear}
        onChangeText={setCourseAndYear}
      />
      <TextInput
        style={styles.input}
        placeholder="Contact Phone (+63...)"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <TextInput
        style={styles.input}
        placeholder="Boarding House / Dormitory & Room # *"
        value={boardingHouse}
        onChangeText={setBoardingHouse}
      />
      <TextInput
        style={styles.input}
        placeholder="Complete Address (Villanueva) *"
        value={address}
        onChangeText={setAddress}
      />
      <TextInput
        style={styles.input}
        placeholder="Landmarks / Gate Directions"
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
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: COLORS.bg,
    gap: 10,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 6 },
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
