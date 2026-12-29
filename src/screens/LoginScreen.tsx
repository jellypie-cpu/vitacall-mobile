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
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useToastStore } from '../store/toastStore';
import { validateEmail, validatePassword } from '../utils/validators';
import { COLORS } from '../constants/theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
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
      const loggedIn = useAuthStore.getState().user;
      useToastStore
        .getState()
        .showPopup('Welcome back', `Signed in as ${loggedIn?.name ?? email.trim()}.`, 'success');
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
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, 16) + 12,
            paddingBottom: Math.max(insets.bottom, 20) + 12,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <View style={styles.brandBadge}>
            <Ionicons name="medkit" size={28} color={COLORS.gold} />
          </View>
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
            style={({ pressed }) => [
              styles.primaryBtn,
              isSubmitting && styles.disabledBtn,
              pressed && styles.pressed,
            ]}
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
            <Pressable
              style={({ pressed }) => pressed && styles.pressed}
              onPress={() => navigation.navigate('Register')}
            >
              <Text style={styles.linkText}>Register as Boarding Student</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.verifyCard}>
          <View style={styles.verifyHeader}>
            <View style={styles.verifyIconWrap}>
              <Ionicons name="qr-code-outline" size={20} color={COLORS.navy} />
            </View>
            <View style={styles.verifyTextCol}>
              <Text style={styles.verifyTitle}>Instant Certificate Verification</Text>
              <Text style={styles.verifySubtitle}>
                No login required. Scan a QR code or enter a verification code to confirm
                authenticity.
              </Text>
            </View>
          </View>
          <Pressable
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            onPress={() => navigation.navigate('PublicVerify')}
            testID="public-verify-button"
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.navy} />
            <Text style={styles.secondaryBtnText}>Scan / Verify Medical Certificate</Text>
          </Pressable>
        </View>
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
    gap: 8,
    marginBottom: 4,
  },
  brandBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 4,
  },
  logo: {
    fontSize: 34,
    fontWeight: '800',
    color: COLORS.navy,
    letterSpacing: -0.5,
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
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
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
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  verifyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  verifyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  verifyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyTextCol: {
    flex: 1,
    gap: 2,
  },
  verifyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  verifySubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  secondaryBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '800',
  },
});
