import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/authStore';
import { useToastStore } from '../store/toastStore';
import { NurseAvailability } from '../types/models';
import { StatusBadge } from '../components/StatusBadge';
import { SignatureImage } from '../components/SignatureImage';
import { SignaturePad } from '../components/SignaturePad';
import { COLORS } from '../constants/theme';

const ROLE_LABEL: Record<string, string> = {
  requester: 'Boarding Student',
  personnel: 'Campus Nurse',
  doctor: 'Campus Physician',
  admin: 'Clinic Director / Admin',
};

const AVAILABILITY_OPTIONS: Array<{
  value: NurseAvailability;
  label: string;
  desc: string;
  color: string;
  bg: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  {
    value: 'available',
    label: 'Available',
    desc: 'Ready for boarding house dispatch',
    color: COLORS.success,
    bg: COLORS.successSoft,
    icon: 'checkmark-circle',
  },
  {
    value: 'dispatched',
    label: 'Dispatched',
    desc: 'Currently on an off-site visit',
    color: COLORS.info,
    bg: COLORS.infoSoft,
    icon: 'navigate-circle',
  },
  {
    value: 'day_off',
    label: 'Day Off',
    desc: 'Unavailable for triage assignment',
    color: COLORS.textMuted,
    bg: '#F1F5F9',
    icon: 'moon',
  },
];

function getInitials(name?: string): string {
  if (!name) return 'VC';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const showPopup = useToastStore((s) => s.showPopup);

  // Photo staging state (requires explicit Save or Cancel)
  const [pendingAvatarUri, setPendingAvatarUri] = useState<string | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);

  // Doctor Digital Signature staging state (requires explicit Save or Cancel)
  const [pendingSignatureUri, setPendingSignatureUri] = useState<string | null>(null);
  const [savingSignature, setSavingSignature] = useState(false);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [isActivelyDrawing, setIsActivelyDrawing] = useState(false);

  // Basic info edit mode (read-only until edit icon is tapped)
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [courseAndYear, setCourseAndYear] = useState(user?.courseAndYear ?? '');
  const [boardingHouse, setBoardingHouse] = useState(user?.boardingHouse ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [landmark, setLandmark] = useState(user?.landmark ?? '');
  const [title, setTitle] = useState(user?.title ?? '');
  const [licenseNumber, setLicenseNumber] = useState(user?.licenseNumber ?? '');

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setPhone(user.phone ?? '');
    setCourseAndYear(user.courseAndYear ?? '');
    setBoardingHouse(user.boardingHouse ?? '');
    setAddress(user.address ?? '');
    setLandmark(user.landmark ?? '');
    setTitle(user.title ?? '');
    setLicenseNumber(user.licenseNumber ?? '');
  }, [user]);

  if (!user) return null;

  const isStudent = user.role === 'requester';
  const isNurse = user.role === 'personnel';
  const isDoctor = user.role === 'doctor';
  const isClinician = user.role === 'personnel' || user.role === 'doctor';
  const currentAvailability: NurseAvailability = user.availabilityStatus ?? 'available';
  const displayAvatarUri = pendingAvatarUri ?? user.avatarUri;
  const displaySignatureUri = pendingSignatureUri ?? user.signatureUri;

  const handlePickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showPopup(
          'Permission Needed',
          'Allow photo library access to change your profile picture.',
          'danger'
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setPendingAvatarUri(result.assets[0].uri);
      }
    } catch (err: unknown) {
      showPopup(
        'Photo Selection Failed',
        err instanceof Error ? err.message : 'Unable to open image picker.',
        'danger'
      );
    }
  };

  const handleSavePhoto = async () => {
    if (!pendingAvatarUri) return;
    setSavingPhoto(true);
    try {
      await updateProfile({ avatarUri: pendingAvatarUri });
      setPendingAvatarUri(null);
      showPopup('Profile Photo Updated', 'Your new profile picture has been saved.', 'success');
    } catch (err: unknown) {
      showPopup(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not save profile picture.',
        'danger'
      );
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleCancelPhoto = () => {
    setPendingAvatarUri(null);
  };

  const handlePickSignature = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showPopup(
          'Permission Needed',
          'Allow photo library access to upload your signature image.',
          'danger'
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [3, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setIsDrawingMode(false);
        setPendingSignatureUri(result.assets[0].uri);
      }
    } catch (err: unknown) {
      showPopup(
        'Signature Selection Failed',
        err instanceof Error ? err.message : 'Unable to open image picker.',
        'danger'
      );
    }
  };

  const handleSaveSignature = async () => {
    if (!pendingSignatureUri) return;
    setSavingSignature(true);
    try {
      await updateProfile({ signatureUri: pendingSignatureUri });
      setPendingSignatureUri(null);
      setIsDrawingMode(false);
      showPopup(
        'Signature Saved',
        'Your digital signature will be applied automatically when signing medical certificates.',
        'success'
      );
    } catch (err: unknown) {
      showPopup(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not save digital signature.',
        'danger'
      );
    } finally {
      setSavingSignature(false);
    }
  };

  const handleCancelSignature = () => {
    setPendingSignatureUri(null);
    setIsDrawingMode(false);
    setIsActivelyDrawing(false);
  };

  const handleAvailabilityChange = async (status: NurseAvailability) => {
    if (status === currentAvailability) return;
    try {
      await updateProfile({ availabilityStatus: status });
      showPopup(
        'Availability Updated',
        `Status set to ${status === 'day_off' ? 'Day Off' : status.charAt(0).toUpperCase() + status.slice(1)}.`,
        'success'
      );
    } catch (err: unknown) {
      showPopup(
        'Update Failed',
        err instanceof Error ? err.message : 'Could not update availability.',
        'danger'
      );
    }
  };

  const handleCancelEdit = () => {
    setName(user.name ?? '');
    setPhone(user.phone ?? '');
    setCourseAndYear(user.courseAndYear ?? '');
    setBoardingHouse(user.boardingHouse ?? '');
    setAddress(user.address ?? '');
    setLandmark(user.landmark ?? '');
    setTitle(user.title ?? '');
    setLicenseNumber(user.licenseNumber ?? '');
    setIsEditing(false);
  };

  const handleSaveInfo = async () => {
    if (!name.trim()) {
      showPopup('Name Required', 'Full name cannot be empty.', 'danger');
      return;
    }
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || undefined,
        ...(isStudent
          ? {
              courseAndYear: courseAndYear.trim() || undefined,
              boardingHouse: boardingHouse.trim() || undefined,
              address: address.trim() || undefined,
              landmark: landmark.trim() || undefined,
            }
          : {}),
        ...(isClinician
          ? {
              title: title.trim() || undefined,
              licenseNumber: licenseNumber.trim() || undefined,
            }
          : {}),
      });
      setIsEditing(false);
      showPopup('Profile Saved', 'Your basic information has been updated.', 'success');
    } catch (err: unknown) {
      showPopup(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not update profile.',
        'danger'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isActivelyDrawing}
      >
        {/* Hero Avatar Card */}
        <View style={styles.heroCard}>
          <Pressable
            style={styles.avatarWrapper}
            onPress={handlePickPhoto}
            accessibilityLabel="Change profile picture"
          >
            {displayAvatarUri ? (
              <Image source={{ uri: displayAvatarUri }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{getInitials(user.name)}</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={16} color={COLORS.navy} />
            </View>
          </Pressable>

          <Text style={styles.heroName}>{user.name}</Text>
          <Text style={styles.heroEmail}>{user.email}</Text>
          <View style={styles.rolePill}>
            <Text style={styles.rolePillText}>{ROLE_LABEL[user.role] ?? user.role}</Text>
          </View>

          {pendingAvatarUri ? (
            <View style={styles.photoActionBox}>
              <Text style={styles.photoHintText}>
                Previewing new photo. Save or cancel to confirm.
              </Text>
              <View style={styles.photoActionRow}>
                <Pressable
                  style={styles.photoCancelBtn}
                  onPress={handleCancelPhoto}
                  disabled={savingPhoto}
                >
                  <Text style={styles.photoCancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={styles.photoSaveBtn}
                  onPress={handleSavePhoto}
                  disabled={savingPhoto}
                >
                  {savingPhoto ? (
                    <ActivityIndicator size="small" color={COLORS.navy} />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={16} color={COLORS.navy} />
                      <Text style={styles.photoSaveText}>Save Photo</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable style={styles.changePhotoBtn} onPress={handlePickPhoto}>
              <Ionicons name="image-outline" size={15} color="#CBD5E1" />
              <Text style={styles.changePhotoText}>Change Profile Picture</Text>
            </Pressable>
          )}
        </View>

        {/* Nurse Availability Card */}
        {isNurse ? (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Duty Availability</Text>
                <Text style={styles.cardSub}>
                  Reflected live in the Campus Physician&apos;s nurse assignment list.
                </Text>
              </View>
            </View>
            <View style={styles.availList}>
              {AVAILABILITY_OPTIONS.map((opt) => {
                const active = currentAvailability === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[
                      styles.availOption,
                      active && { borderColor: opt.color, backgroundColor: opt.bg },
                    ]}
                    onPress={() => handleAvailabilityChange(opt.value)}
                  >
                    <Ionicons name={opt.icon} size={20} color={opt.color} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.availLabel, active && { color: COLORS.navy }]}>
                        {opt.label}
                      </Text>
                      <Text style={styles.availDesc}>{opt.desc}</Text>
                    </View>
                    {active ? (
                      <Ionicons name="radio-button-on" size={18} color={opt.color} />
                    ) : (
                      <Ionicons name="radio-button-off" size={18} color="#CBD5E1" />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Doctor Digital Signature Card */}
        {isDoctor ? (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Physician Digital Signature</Text>
                <Text style={styles.cardSub}>
                  Applied automatically when validating and signing student medical certificates.
                </Text>
              </View>
            </View>

            {isDrawingMode ? (
              <View style={styles.sigConfirmBox}>
                <SignaturePad
                  onChange={setPendingSignatureUri}
                  onDrawingChange={setIsActivelyDrawing}
                />
                <View style={styles.editActionsRow}>
                  <Pressable
                    style={styles.cancelBtn}
                    onPress={handleCancelSignature}
                    disabled={savingSignature}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.saveBtn,
                      (!pendingSignatureUri || savingSignature) && { opacity: 0.5 },
                    ]}
                    onPress={handleSaveSignature}
                    disabled={!pendingSignatureUri || savingSignature}
                  >
                    {savingSignature ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveBtnText}>Save Signature</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.sigPreviewBox}>
                  {displaySignatureUri ? (
                    <SignatureImage uri={displaySignatureUri} height={92} />
                  ) : (
                    <View style={styles.sigPlaceholder}>
                      <Ionicons name="pencil-outline" size={24} color="#94A3B8" />
                      <Text style={styles.sigPlaceholderText}>No signature saved yet</Text>
                    </View>
                  )}
                  <View style={styles.sigLine} />
                  <Text style={styles.sigDoctorName}>{user.name}</Text>
                  {user.licenseNumber ? (
                    <Text style={styles.sigDoctorLicense}>PRC License: {user.licenseNumber}</Text>
                  ) : null}
                </View>

                {pendingSignatureUri ? (
                  <View style={styles.sigConfirmBox}>
                    <Text style={styles.sigConfirmHint}>
                      Previewing new signature. Save or cancel to confirm.
                    </Text>
                    <View style={styles.editActionsRow}>
                      <Pressable
                        style={styles.cancelBtn}
                        onPress={handleCancelSignature}
                        disabled={savingSignature}
                      >
                        <Text style={styles.cancelBtnText}>Cancel</Text>
                      </Pressable>
                      <Pressable
                        style={styles.saveBtn}
                        onPress={handleSaveSignature}
                        disabled={savingSignature}
                      >
                        {savingSignature ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.saveBtnText}>Save Signature</Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.sigBtnRow}>
                    <Pressable
                      style={styles.drawSigBtn}
                      onPress={() => {
                        setPendingSignatureUri(null);
                        setIsDrawingMode(true);
                      }}
                    >
                      <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.drawSigBtnText}>Draw Signature</Text>
                    </Pressable>
                    <Pressable style={styles.uploadSigBtn} onPress={handlePickSignature}>
                      <Ionicons name="cloud-upload-outline" size={16} color={COLORS.navy} />
                      <Text style={styles.uploadSigBtnText}>Upload Image</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </View>
        ) : null}

        {/* Basic Information Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Basic Information</Text>
            {!isEditing ? (
              <Pressable
                style={styles.editIconBtn}
                onPress={() => setIsEditing(true)}
                accessibilityLabel="Edit basic information"
              >
                <Ionicons name="create-outline" size={17} color={COLORS.navy} />
                <Text style={styles.editIconText}>Edit</Text>
              </Pressable>
            ) : null}
          </View>

          {!isEditing ? (
            <View style={styles.infoList}>
              <InfoRow label="Full Name" value={user.name} />
              <InfoRow label="Email Address" value={user.email} />
              <InfoRow label="Phone Number" value={user.phone || 'Not set'} />

              {isStudent ? (
                <>
                  <InfoRow label="Student ID" value={user.studentId || 'Not set'} />
                  <InfoRow label="Course & Year" value={user.courseAndYear || 'Not set'} />
                  <InfoRow label="Boarding House" value={user.boardingHouse || 'Not set'} />
                  <InfoRow label="Address" value={user.address || 'Not set'} />
                  <InfoRow label="Landmark" value={user.landmark || 'Not set'} />
                  <View style={styles.statusRow}>
                    <Text style={styles.infoLabel}>COR Verification</Text>
                    <StatusBadge
                      label={(user.verificationStatus ?? 'unverified').toUpperCase()}
                      tone={
                        user.verificationStatus === 'verified'
                          ? 'success'
                          : user.verificationStatus === 'pending'
                          ? 'warning'
                          : user.verificationStatus === 'rejected'
                          ? 'danger'
                          : 'neutral'
                      }
                    />
                  </View>
                </>
              ) : null}

              {isClinician ? (
                <>
                  <InfoRow label="Clinical Title" value={user.title || 'Not set'} />
                  <InfoRow label="PRC License No." value={user.licenseNumber || 'Not set'} />
                </>
              ) : null}
            </View>
          ) : (
            <View style={styles.formStack}>
              <FieldInput label="Full Name" value={name} onChangeText={setName} />
              <FieldInput
                label="Phone Number"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />

              {isStudent ? (
                <>
                  <FieldInput
                    label="Course & Year"
                    value={courseAndYear}
                    onChangeText={setCourseAndYear}
                  />
                  <FieldInput
                    label="Boarding House"
                    value={boardingHouse}
                    onChangeText={setBoardingHouse}
                  />
                  <FieldInput label="Address" value={address} onChangeText={setAddress} />
                  <FieldInput label="Landmark" value={landmark} onChangeText={setLandmark} />
                </>
              ) : null}

              {isClinician ? (
                <>
                  <FieldInput label="Clinical Title" value={title} onChangeText={setTitle} />
                  <FieldInput
                    label="PRC License No."
                    value={licenseNumber}
                    onChangeText={setLicenseNumber}
                  />
                </>
              ) : null}

              <View style={styles.editActionsRow}>
                <Pressable
                  style={styles.cancelBtn}
                  onPress={handleCancelEdit}
                  disabled={isSubmitting}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={styles.saveBtn}
                  onPress={handleSaveInfo}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Changes</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function FieldInput({
  label,
  value,
  onChangeText,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  keyboardType?: 'default' | 'phone-pad';
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
        placeholderTextColor="#94A3B8"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  heroCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarImage: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: COLORS.gold,
  },
  avatarFallback: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarInitials: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.navy,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.gold,
    borderWidth: 2,
    borderColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroEmail: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  rolePill: {
    marginTop: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rolePillText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: '700',
  },
  changePhotoBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  changePhotoText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  photoActionBox: {
    width: '100%',
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    gap: 10,
  },
  photoHintText: {
    color: '#FDE68A',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  photoCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCancelText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  photoSaveBtn: {
    flex: 1.3,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoSaveText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '800',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  editIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editIconText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  availList: {
    gap: 8,
  },
  availOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  availLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  availDesc: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  infoList: {
    gap: 10,
  },
  infoRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  formStack: {
    gap: 12,
  },
  inputGroup: {
    gap: 5,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  editActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  saveBtn: {
    flex: 1.4,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sigPreviewBox: {
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  sigPreviewImage: {
    width: '100%',
    height: 92,
  },
  sigPlaceholder: {
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sigPlaceholderText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  sigLine: {
    width: '75%',
    height: 1,
    backgroundColor: '#CBD5E1',
    marginTop: 4,
  },
  sigDoctorName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
  sigDoctorLicense: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  sigConfirmBox: {
    marginTop: 10,
    gap: 6,
  },
  sigConfirmHint: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
    textAlign: 'center',
  },
  sigBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  drawSigBtn: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
  },
  drawSigBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  uploadSigBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  uploadSigBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy,
  },
});
