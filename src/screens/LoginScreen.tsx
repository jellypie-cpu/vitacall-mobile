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
import { StatusBar } from 'expo-status-bar';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { validateEmail, validatePassword } from '../utils/validators';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const login = useAuthStore((s) => s.login);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const serverError = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const handleLogin = async () => {
    clearError();
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setFieldError(emailCheck.error ?? 'Invalid email');
      return;
    }
    const passCheck = validatePassword(password);
    if (!passCheck.valid) {
      setFieldError(passCheck.error ?? 'Invalid password');
      return;
    }
    setFieldError(null);
    try {
      await login(email, password);
    } catch {
      // Server error is displayed from store
    }
  };

  const displayError = fieldError || serverError;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Text style={styles.logo}>
            Vita<Text style={styles.logoAccent}>Call</Text>
          </Text>
          <Text style={styles.subtitle}>
            USTP Villanueva Boarding Student Health &amp; Monitoring
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Sign In to Portal</Text>

          {displayError ? (
            <View style={styles.errorBox} testID="login-error">
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>USTP Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="your.name@ustp.edu.ph"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
            testID="login-email-input"
          />

          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Enter password"
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              testID="login-password-input"
            />
            <Pressable
              style={styles.toggleBtn}
              onPress={() => setShowPassword((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              testID="login-password-toggle"
            >
              <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.primaryBtn, isSubmitting && styles.disabledBtn]}
            onPress={handleLogin}
            disabled={isSubmitting}
            testID="login-submit-button"
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </Pressable>

          <View style={styles.linksRow}>
            <Pressable onPress={() => navigation.navigate('Register')}>
              <Text style={styles.linkText}>Register as Boarding Student</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          style={styles.secondaryBtn}
          onPress={() => navigation.navigate('PublicVerify')}
          testID="public-verify-button"
        >
          <Text style={styles.secondaryBtnText}>Scan / Verify Medical Certificate (Public)</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 18,
  },
  brand: {
    alignItems: 'center',
    gap: 6,
  },
  logo: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.navy,
  },
  logoAccent: {
    color: COLORS.gold,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: '#FFFFFF',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toggleText: {
    color: COLORS.info,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    padding: 12,
    borderRadius: 10,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  linksRow: {
    alignItems: 'center',
    marginTop: 8,
  },
  linkText: {
    color: COLORS.info,
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: COLORS.card,
  },
  secondaryBtnText: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '700',
  },
});
