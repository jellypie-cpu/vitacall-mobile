import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from '../types/navigation';
import { useAuthStore } from '../store/authStore';
import { useRequestStore } from '../store/requestStore';
import { UrgencyLevel } from '../types/models';
import { validateCheckupInput } from '../utils/validators';
import { COLORS } from '../constants/theme';

type Props = BottomTabScreenProps<MainTabParamList, 'RequestCheckup'>;

const SYMPTOM_OPTIONS = [
  'High Fever',
  'Severe Cough',
  'Chills / Body Aches',
  'Diarrhea / Vomiting',
  'Severe Dizziness',
  'Sore Throat',
  'Severe Headache',
  'Skin Rashes',
];

export function RequestCheckupScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const submitCheckup = useRequestStore((s) => s.submitCheckup);
  const submitting = useRequestStore((s) => s.submitting);

  const [urgency, setUrgency] = useState<UrgencyLevel>('moderate');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [symptomDetails, setSymptomDetails] = useState('');
  const [temperature, setTemperature] = useState('');
  const [canWalk, setCanWalk] = useState(false);
  const [hasCompanion, setHasCompanion] = useState(false);
  const [boardingHouse, setBoardingHouse] = useState(user?.boardingHouse ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [landmark, setLandmark] = useState(user?.landmark ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  const toggleSymptom = (symptom: string) => {
    setSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  // Device API: Request GPS permission at the moment of use, with denial handled cleanly
  const handleDetectLocation = async () => {
    setLocating(true);
    setLocationDenied(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationDenied(true);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coordsText = `GPS: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
      const places = await Location.reverseGeocodeAsync(pos.coords);
      if (places.length > 0) {
        const p = places[0];
        const formatted = [p.street, p.district, p.city, p.region].filter(Boolean).join(', ');
        if (formatted) setAddress(formatted);
      }
      setLandmark((prev) => (prev ? `${prev} (${coordsText})` : coordsText));
    } catch {
      setError('Could not detect GPS location. You can enter your boarding house address manually.');
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async () => {
    const check = validateCheckupInput({ symptoms, boardingHouse, address });
    if (!check.valid) {
      setError(check.error ?? 'Please complete all required fields.');
      return;
    }
    setError(null);
    try {
      await submitCheckup({
        urgency,
        symptoms,
        symptomDetails: symptomDetails.trim(),
        temperature: temperature.trim(),
        canWalk,
        hasCompanion,
        preferredTime: 'As soon as possible',
        boardingHouse: boardingHouse.trim(),
        address: address.trim(),
        landmark: landmark.trim(),
        phone: phone.trim(),
      });
      setSymptoms([]);
      setSymptomDetails('');
      setTemperature('');
      Alert.alert('Request Submitted', 'Your checkup request is now in the Doctor triage queue.', [
        { text: 'View Dashboard', onPress: () => navigation.navigate('Dashboard') },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Request Off-Site Health Checkup</Text>
      <Text style={styles.subtitle}>
        USTP Villanueva Health Personnel will visit your boarding house.
      </Text>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.label}>Urgency Level</Text>
      <View style={styles.row}>
        {(['mild', 'moderate', 'high'] as const).map((level) => (
          <Pressable
            key={level}
            style={[styles.chip, urgency === level && styles.chipActive]}
            onPress={() => setUrgency(level)}
          >
            <Text style={[styles.chipText, urgency === level && styles.chipTextActive]}>
              {level.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Select Primary Symptoms *</Text>
      <View style={styles.wrap}>
        {SYMPTOM_OPTIONS.map((sym) => {
          const active = symptoms.includes(sym);
          return (
            <Pressable
              key={sym}
              style={[styles.symChip, active && styles.chipActive]}
              onPress={() => toggleSymptom(sym)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{sym}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Estimated Temperature (°C), e.g. 38.4"
        keyboardType="decimal-pad"
        value={temperature}
        onChangeText={setTemperature}
      />
      <TextInput
        style={[styles.input, styles.multiline]}
        placeholder="Describe how you feel / onset..."
        multiline
        numberOfLines={3}
        value={symptomDetails}
        onChangeText={setSymptomDetails}
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Can walk unassisted?</Text>
        <Switch value={canWalk} onValueChange={setCanWalk} />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Someone with you in boarding house?</Text>
        <Switch value={hasCompanion} onValueChange={setHasCompanion} />
      </View>

      <View style={styles.locationHeader}>
        <Text style={styles.label}>Boarding House Location *</Text>
        <Pressable style={styles.gpsBtn} onPress={handleDetectLocation} disabled={locating}>
          <Text style={styles.gpsBtnText}>
            {locating ? 'Detecting...' : 'Use Current GPS'}
          </Text>
        </Pressable>
      </View>

      {locationDenied ? (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            Location permission was denied. You can still type your address manually or enable
            location access in Settings.
          </Text>
          <Pressable onPress={() => void Linking.openSettings()}>
            <Text style={styles.settingsLink}>Open Device Settings</Text>
          </Pressable>
        </View>
      ) : null}

      <TextInput
        style={styles.input}
        placeholder="Boarding House Name & Room # *"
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
        placeholder="Landmark / Gate Directions"
        value={landmark}
        onChangeText={setLandmark}
      />
      <TextInput
        style={styles.input}
        placeholder="Contact Phone"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />

      <Pressable
        style={[styles.submitBtn, submitting && styles.disabled]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.submitText}>Submit Checkup Request</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.bg, gap: 10, paddingBottom: 32 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.navy },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  row: { flexDirection: 'row', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  symChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  chipTextActive: { color: '#FFFFFF' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
  },
  multiline: { minHeight: 74, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  switchLabel: { fontSize: 13, color: COLORS.text },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  gpsBtn: {
    backgroundColor: COLORS.infoSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  gpsBtnText: { color: COLORS.info, fontWeight: '700', fontSize: 12 },
  warningBox: {
    backgroundColor: COLORS.warningSoft,
    padding: 12,
    borderRadius: 10,
    gap: 6,
  },
  warningText: { fontSize: 12, color: COLORS.navy },
  settingsLink: { color: COLORS.info, fontWeight: '700', fontSize: 12 },
  errorBox: { backgroundColor: COLORS.dangerSoft, padding: 12, borderRadius: 10 },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },
  submitBtn: {
    backgroundColor: COLORS.navy,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  disabled: { opacity: 0.65 },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
