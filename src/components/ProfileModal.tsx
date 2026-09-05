import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Switch,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useProfile';
import { useToast } from '../context/ToastContext';
import { UserAvatar } from './UserAvatar';
import { userService } from '../services/userService';

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

// Pure JS base64 to Uint8Array converter for React Native
function decodeBase64ToUint8Array(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  const str = base64.replace(/[\r\n\t ]/g, '').replace(/=+$/, '');
  const output: number[] = [];

  for (let bc = 0, bs = 0, buffer, idx = 0; (buffer = str.charAt(idx++)); ) {
    const charIndex = chars.indexOf(buffer);
    if (charIndex !== -1) {
      bs = bc % 4 ? bs * 64 + charIndex : charIndex;
      if (bc++ % 4) {
        output.push(255 & (bs >> ((-2 * bc) & 6)));
      }
    }
  }

  return new Uint8Array(output);
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ visible, onClose }) => {
  const { isDarkMode, toggleDarkMode, isFyersConnected } = useApp();
  const theme = isDarkMode ? darkColors : colors;
  const {
    user,
    profile,
    loading: profileLoading,
    refreshProfile,
    updateProfileName,
    updateProfileAvatar,
    removeProfileAvatar,
  } = useProfile();
  const { signOut } = useAuth();
  const { showToast } = useToast();

  const [isEditingName, setIsEditingName] = useState(false);
  const [firstNameInput, setFirstNameInput] = useState(profile?.first_name || '');
  const [lastNameInput, setLastNameInput] = useState(profile?.last_name || '');
  const [isSavingName, setIsSavingName] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [confirmLogout, setConfirmLogout] = useState(false);

  // Sync profile when modal becomes visible
  useEffect(() => {
    if (visible) {
      refreshProfile();
      setIsEditingName(false);
      setConfirmLogout(false);
    }
  }, [visible, refreshProfile]);

  // Keep form inputs updated when profile state changes
  useEffect(() => {
    if (profile) {
      setFirstNameInput(profile.first_name || '');
      setLastNameInput(profile.last_name || '');
    }
  }, [profile]);

  const email = profile?.email || user?.email || '—';
  const firstName = profile?.first_name || '';
  const lastName = profile?.last_name || '';
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || email;

  const createdAt = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Recent';

  // Handle Edit Profile Save
  const handleSaveProfileName = async () => {
    if (!firstNameInput.trim()) {
      showToast({ type: 'error', message: 'First name cannot be empty.' });
      return;
    }

    setIsSavingName(true);
    try {
      const result = await updateProfileName(firstNameInput.trim(), lastNameInput.trim());
      if (result.success) {
        showToast({ type: 'success', message: 'Profile updated successfully' });
        setIsEditingName(false);
        await refreshProfile();
      } else {
        showToast({ type: 'error', message: result.error || 'Failed to update profile.' });
      }
    } finally {
      setIsSavingName(false);
    }
  };

  // Handle Pick and Upload Avatar
  const handleChangeAvatar = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        maxWidth: 300,
        maxHeight: 300,
        quality: 0.7,
        includeBase64: true,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        showToast({
          type: 'error',
          message: result.errorMessage || 'Failed to select image.',
        });
        return;
      }

      const asset = result.assets?.[0];
      if (!asset || (!asset.base64 && !asset.uri)) {
        showToast({
          type: 'error',
          message: 'No image was selected.',
        });
        return;
      }

      setIsUploadingAvatar(true);

      let buffer: Uint8Array;
      if (asset.base64) {
        buffer = decodeBase64ToUint8Array(asset.base64);
      } else {
        const response = await fetch(asset.uri!);
        const blob = await response.blob();
        const reader = new FileReader();
        const arrayBufferPromise = new Promise<ArrayBuffer>((resolve, reject) => {
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = reject;
          reader.readAsArrayBuffer(blob);
        });
        const arrayBuffer = await arrayBufferPromise;
        buffer = new Uint8Array(arrayBuffer);
      }

      const fileExt = asset.fileName?.split('.').pop() || 'jpg';
      const contentType = asset.type || 'image/jpeg';
      const fallbackDataUri = asset.base64
        ? `data:${contentType};base64,${asset.base64}`
        : asset.uri || undefined;

      const uploadedUrl = await userService.uploadAvatar(
        user!.id,
        buffer,
        contentType,
        fileExt,
        fallbackDataUri
      );

      if (uploadedUrl) {
        await updateProfileAvatar(uploadedUrl);
        await refreshProfile();
        showToast({
          type: 'success',
          message: 'Profile picture updated',
        });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        message: err.message || 'Failed to upload profile picture.',
      });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Handle Remove Avatar
  const handleRemoveAvatar = async () => {
    setIsUploadingAvatar(true);
    try {
      const res = await removeProfileAvatar();
      if (res.success) {
        await refreshProfile();
        showToast({
          type: 'info',
          message: 'Profile picture removed',
        });
      } else {
        showToast({
          type: 'error',
          message: res.error || 'Failed to remove picture',
        });
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Handle Confirm Logout
  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      onClose();
    } catch {
      // Sign out handled gracefully
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>VStock Account</Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                User profile & session management
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: isDarkMode ? '#1E293B' : '#F1F5F9' }]}
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={[styles.closeBtnText, { color: theme.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Avatar & Photo Actions Section */}
            <View
              style={[
                styles.avatarSection,
                {
                  backgroundColor: isDarkMode ? '#0F172A' : '#F8FAFC',
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.avatarWrapper}>
                <UserAvatar
                  avatarUrl={profile?.avatar_url}
                  firstName={firstName}
                  lastName={lastName}
                  size={72}
                  fontSize={26}
                />
                {isUploadingAvatar && (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator color="#00D09C" size="small" />
                  </View>
                )}
              </View>

              <View style={styles.avatarDetails}>
                <Text style={[styles.userNameTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                  {fullName}
                </Text>
                <Text style={[styles.userEmailText, { color: theme.textMuted }]} numberOfLines={1}>
                  {email}
                </Text>

                {/* Avatar Action Buttons */}
                <View style={styles.avatarBtnRow}>
                  <TouchableOpacity
                    style={[styles.smallActionBtn, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}
                    onPress={handleChangeAvatar}
                    disabled={isUploadingAvatar}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.smallActionBtnText, { color: theme.accent }]}>
                      📷 Change Picture
                    </Text>
                  </TouchableOpacity>

                  {profile?.avatar_url && (
                    <TouchableOpacity
                      style={[
                        styles.smallActionBtn,
                        { backgroundColor: isDarkMode ? '#450A0A' : '#FEF2F2', borderColor: isDarkMode ? '#991B1B' : '#FCA5A5' },
                      ]}
                      onPress={handleRemoveAvatar}
                      disabled={isUploadingAvatar}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.smallActionBtnText, { color: '#EF4444' }]}>
                        ✕ Remove
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>

            {/* Profile Info / Edit Section */}
            <View
              style={[
                styles.infoCard,
                {
                  backgroundColor: isDarkMode ? '#0F172A' : '#F8FAFC',
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.infoHeaderRow}>
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  Personal Details
                </Text>
                {!isEditingName && (
                  <TouchableOpacity
                    onPress={() => {
                      setFirstNameInput(profile?.first_name || '');
                      setLastNameInput(profile?.last_name || '');
                      setIsEditingName(true);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.editLinkText, { color: theme.accent }]}>
                      ✏️ Edit Profile
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {isEditingName ? (
                <View style={styles.editForm}>
                  <View style={styles.editInputGroup}>
                    <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                      First Name
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          color: theme.textPrimary,
                        },
                      ]}
                      value={firstNameInput}
                      onChangeText={setFirstNameInput}
                      placeholder="First Name"
                      placeholderTextColor={theme.textMuted}
                    />
                  </View>

                  <View style={styles.editInputGroup}>
                    <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                      Last Name
                    </Text>
                    <TextInput
                      style={[
                        styles.textInput,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          color: theme.textPrimary,
                        },
                      ]}
                      value={lastNameInput}
                      onChangeText={setLastNameInput}
                      placeholder="Last Name"
                      placeholderTextColor={theme.textMuted}
                    />
                  </View>

                  <View style={styles.editActionRow}>
                    <TouchableOpacity
                      style={[styles.saveBtn, { backgroundColor: theme.accent }]}
                      onPress={handleSaveProfileName}
                      disabled={isSavingName}
                      activeOpacity={0.8}
                    >
                      {isSavingName ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.saveBtnText}>Save Changes</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.cancelBtn, { borderColor: theme.border }]}
                      onPress={() => setIsEditingName(false)}
                      disabled={isSavingName}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.cancelBtnText, { color: theme.textSecondary }]}>
                        Cancel
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.detailsList}>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: theme.textMuted }]}>First Name</Text>
                    <Text style={[styles.detailValue, { color: theme.textPrimary }]}>{firstName || '—'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: theme.textMuted }]}>Last Name</Text>
                    <Text style={[styles.detailValue, { color: theme.textPrimary }]}>{lastName || '—'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: theme.textMuted }]}>Email</Text>
                    <Text style={[styles.detailValue, { color: theme.textPrimary }]}>{email}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Services & Status List */}
            <View style={styles.statusList}>
              <View
                style={[
                  styles.statusRow,
                  { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>
                  Authentication
                </Text>
                <View style={styles.statusBadge}>
                  <Text style={[styles.statusValue, { color: '#10B981' }]}>
                    ● Supabase Active
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.statusRow,
                  { borderBottomColor: theme.border, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>
                  Live Market Feed
                </Text>
                <View style={styles.statusBadge}>
                  <Text
                    style={[
                      styles.statusValue,
                      { color: isFyersConnected ? '#10B981' : theme.textMuted },
                    ]}
                  >
                    {isFyersConnected ? '● FYERS Live' : '○ Demo Feed'}
                  </Text>
                </View>
              </View>

              <View style={styles.statusRow}>
                <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>
                  Joined On
                </Text>
                <View style={styles.statusBadge}>
                  <Text style={[styles.statusValue, { color: theme.textMuted }]}>
                    {createdAt}
                  </Text>
                </View>
              </View>

              {/* Dark Mode Theme Option */}
              <TouchableOpacity
                style={[
                  styles.statusRow,
                  {
                    borderTopColor: theme.border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    marginTop: 4,
                    paddingTop: spacing.sm,
                  },
                ]}
                onPress={toggleDarkMode}
                activeOpacity={0.7}
              >
                <View style={styles.statusLabelContainer}>
                  <Text style={{ fontSize: 16, marginRight: 10 }}>{isDarkMode ? '🌙' : '☀️'}</Text>
                  <View>
                    <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>
                      Dark Mode
                    </Text>
                    <Text style={[styles.statusSubLabel, { color: theme.textMuted }]}>
                      {isDarkMode ? 'Dark theme active' : 'Light theme active'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isDarkMode}
                  onValueChange={toggleDarkMode}
                  trackColor={{ false: '#CBD5E1', true: '#2563EB' }}
                  thumbColor="#FFFFFF"
                />
              </TouchableOpacity>
            </View>

            {/* Logout Button */}
            {confirmLogout ? (
              <View
                style={[
                  styles.logoutConfirmBox,
                  {
                    backgroundColor: isDarkMode ? '#450A0A' : '#FEF2F2',
                    borderColor: isDarkMode ? '#991B1B' : '#FCA5A5',
                  },
                ]}
              >
                <Text style={[styles.logoutConfirmTitle, { color: theme.textPrimary }]}>
                  Are you sure you want to log out?
                </Text>
                <View style={styles.logoutConfirmActions}>
                  <TouchableOpacity
                    style={[styles.confirmLogoutBtn, { backgroundColor: '#DC2626' }]}
                    onPress={handleConfirmLogout}
                    disabled={loggingOut}
                    activeOpacity={0.8}
                  >
                    {loggingOut ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.confirmLogoutText}>Yes, Log Out</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.cancelLogoutBtn, { borderColor: theme.border }]}
                    onPress={() => setConfirmLogout(false)}
                    disabled={loggingOut}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.cancelLogoutText, { color: theme.textSecondary }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.logoutButton,
                  {
                    backgroundColor: isDarkMode ? '#450A0A' : '#FEF2F2',
                    borderColor: isDarkMode ? '#991B1B' : '#FCA5A5',
                  },
                ]}
                onPress={() => setConfirmLogout(true)}
                disabled={loggingOut}
                activeOpacity={0.8}
              >
                <Text style={[styles.logoutButtonText, { color: '#DC2626' }]}>
                  🚪 Log Out of VStock
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.lg,
  },
  subtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontFamily: typography.fonts.bold,
  },
  avatarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: spacing.md,
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarDetails: {
    flex: 1,
  },
  userNameTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.base,
    marginBottom: 2,
  },
  userEmailText: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.xs,
    marginBottom: spacing.xs,
  },
  avatarBtnRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  smallActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  smallActionBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  infoCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  infoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.sm,
  },
  editLinkText: {
    fontFamily: typography.fonts.semibold,
    fontSize: typography.sizes.xs,
  },
  detailsList: {
    gap: spacing.xs,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  detailLabel: {
    fontSize: typography.sizes.xs,
    fontFamily: typography.fonts.regular,
  },
  detailValue: {
    fontSize: typography.sizes.xs,
    fontFamily: typography.fonts.semibold,
  },
  editForm: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  editInputGroup: {
    marginBottom: 4,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    fontSize: typography.sizes.sm,
  },
  editActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  saveBtn: {
    flex: 1,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: typography.sizes.xs,
    fontWeight: '700',
  },
  cancelBtn: {
    flex: 1,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: typography.sizes.xs,
    fontWeight: '600',
  },
  statusList: {
    marginBottom: spacing.md,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  statusLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusSubLabel: {
    fontFamily: typography.fonts.regular,
    fontSize: 10,
    marginTop: 1,
  },
  statusLabel: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.xs,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusValue: {
    fontFamily: typography.fonts.medium,
    fontSize: typography.sizes.xs,
  },
  logoutButton: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  logoutButtonText: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.sm,
  },
  logoutConfirmBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.xs,
    alignItems: 'center',
  },
  logoutConfirmTitle: {
    fontFamily: typography.fonts.semibold,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  logoutConfirmActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  confirmLogoutBtn: {
    flex: 1,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLogoutText: {
    color: '#FFFFFF',
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.xs,
  },
  cancelLogoutBtn: {
    flex: 1,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLogoutText: {
    fontFamily: typography.fonts.medium,
    fontSize: typography.sizes.xs,
  },
});

