/**
 * RecordScreen — the core memory creation experience.
 *
 * Flow:
 *  1. Tap record → mic activates, waveform animates
 *  2. Stop → review recording with playback
 *  3. Add context (who, when, where, language)
 *  4. Attach photos (optional)
 *  5. Save → queued for transcription + narration
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Spacing, Radius } from '../theme';
import { RecordButton } from '../components/RecordButton';
import { WaveformBar } from '../components/WaveformBar';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import type { AppNavigation } from '../navigation/RootNavigator';

const LANGUAGES = [
  { code: 'ne-NP', flag: '🇳🇵', name: 'Nepali' },
  { code: 'en-US', flag: '🇺🇸', name: 'English' },
  { code: 'hi-IN', flag: '🇮🇳', name: 'Hindi' },
  { code: 'es-ES', flag: '🇪🇸', name: 'Spanish' },
  { code: 'fr-FR', flag: '🇫🇷', name: 'French' },
  { code: 'de-DE', flag: '🇩🇪', name: 'German' },
  { code: 'ja-JP', flag: '🇯🇵', name: 'Japanese' },
  { code: 'ko-KR', flag: '🇰🇷', name: 'Korean' },
  { code: 'zh-CN', flag: '🇨🇳', name: 'Chinese' },
  { code: 'ar-SA', flag: '🇸🇦', name: 'Arabic' },
  { code: 'pt-BR', flag: '🇧🇷', name: 'Portuguese' },
  { code: 'ru-RU', flag: '🇷🇺', name: 'Russian' },
  { code: 'it-IT', flag: '🇮🇹', name: 'Italian' },
  { code: 'tr-TR', flag: '🇹🇷', name: 'Turkish' },
  { code: 'vi-VN', flag: '🇻🇳', name: 'Vietnamese' },
  { code: 'th-TH', flag: '🇹🇭', name: 'Thai' },
  { code: 'bn-BD', flag: '🇧🇩', name: 'Bengali' },
  { code: 'ur-PK', flag: '🇵🇰', name: 'Urdu' },
  { code: 'sw-KE', flag: '🇰🇪', name: 'Swahili' },
  { code: 'id-ID', flag: '🇮🇩', name: 'Indonesian' },
] as const;

interface Props {
  navigation: AppNavigation;
}

export function RecordScreen({ navigation }: Props) {
  const recorder = useAudioRecorder();

  const [person, setPerson] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [selectedLang, setSelectedLang] = useState('ne-NP');
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  async function handleRecordPress() {
    if (recorder.state === 'idle') {
      await recorder.start();
    } else if (recorder.state === 'recording') {
      const uri = await recorder.stop();
      setAudioUri(uri);
      setShowForm(true);
    } else if (recorder.state === 'stopped') {
      // Re-record
      setAudioUri(null);
      setShowForm(false);
      await recorder.discard();
    }
  }

  async function handleSave() {
    if (!audioUri && !showForm) {
      Alert.alert('Nothing to save', 'Record a memory first.');
      return;
    }
    if (!person.trim()) {
      Alert.alert('Who is this?', 'Please add the person telling this story.');
      return;
    }
    // TODO: Upload audioUri to API, queue transcription + narration
    Alert.alert(
      'Memory Saved!',
      'Your memory is being processed. Transcription and narration will be ready shortly.',
      [{ text: 'Done', onPress: () => navigation.goBack() }],
    );
  }

  const selectedLangData = LANGUAGES.find((l) => l.code === selectedLang);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.backBtn}>← Back</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Record a Memory</Text>
            <View style={{ width: 60 }} />
          </View>

          {/* Recorder card */}
          <View style={styles.recorderCard}>
            {/* Timer */}
            <Text
              style={[
                styles.timer,
                recorder.state === 'recording' && { color: Colors.accentGold },
              ]}
            >
              {recorder.formattedDuration}
            </Text>

            {/* Waveform */}
            <View style={styles.waveformContainer}>
              <WaveformBar isActive={recorder.state === 'recording'} />
            </View>

            {/* Record button */}
            <View style={styles.buttonRow}>
              <RecordButton state={recorder.state} onPress={() => { void handleRecordPress(); }} />
            </View>

            {/* State hint */}
            <Text style={styles.hint}>
              {recorder.state === 'idle' && 'Tap to start recording'}
              {recorder.state === 'requesting' && 'Requesting microphone access...'}
              {recorder.state === 'recording' && 'Recording — tap to stop'}
              {recorder.state === 'stopped' && 'Recording complete — add details below'}
            </Text>

            {/* Re-record option */}
            {recorder.state === 'stopped' && (
              <TouchableOpacity
                onPress={() => { setAudioUri(null); setShowForm(false); void recorder.discard(); }}
                style={styles.rerecord}
              >
                <Text style={styles.rerecordText}>↩ Re-record</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Or upload */}
          {recorder.state === 'idle' && (
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or upload existing audio</Text>
              <View style={styles.dividerLine} />
            </View>
          )}

          {/* Memory details form — shown after recording */}
          {showForm && (
            <View style={styles.form}>
              <Text style={styles.formTitle}>Memory Details</Text>

              <TextInput
                style={styles.input}
                placeholder="Who is telling this story? (e.g. Dad, Grandma)"
                placeholderTextColor={Colors.textMuted}
                value={person}
                onChangeText={setPerson}
              />
              <TextInput
                style={styles.input}
                placeholder="When did this memory happen? (e.g. 1987)"
                placeholderTextColor={Colors.textMuted}
                value={date}
                onChangeText={setDate}
                keyboardType="numeric"
              />
              <TextInput
                style={styles.input}
                placeholder="Where? City, country"
                placeholderTextColor={Colors.textMuted}
                value={location}
                onChangeText={setLocation}
              />

              {/* Language selector */}
              <Text style={styles.langLabel}>AI Narration Language</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.langScroll}
                contentContainerStyle={styles.langContent}
              >
                {LANGUAGES.map((lang) => (
                  <TouchableOpacity
                    key={lang.code}
                    onPress={() => setSelectedLang(lang.code)}
                    style={[
                      styles.langPill,
                      selectedLang === lang.code && styles.langPillActive,
                    ]}
                  >
                    <Text style={styles.langFlag}>{lang.flag}</Text>
                    <Text
                      style={[
                        styles.langName,
                        selectedLang === lang.code && styles.langNameActive,
                      ]}
                    >
                      {lang.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TouchableOpacity style={styles.saveButton} onPress={() => { void handleSave(); }}>
                <Text style={styles.saveButtonText}>
                  Save Memory · Narrate in {selectedLangData?.flag} {selectedLangData?.name}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  backBtn: { color: Colors.textMuted, fontSize: 14 },
  title: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Georgia',
  },
  recorderCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  timer: {
    color: Colors.textMuted,
    fontSize: 40,
    fontVariant: ['tabular-nums'],
    fontWeight: '300',
    letterSpacing: 2,
  },
  waveformContainer: { width: '100%', alignItems: 'center' },
  buttonRow: { alignItems: 'center' },
  hint: { color: Colors.textMuted, fontSize: 13 },
  rerecord: { paddingVertical: 4 },
  rerecordText: { color: Colors.textMuted, fontSize: 13 },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginVertical: Spacing.md,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { color: Colors.textMuted, fontSize: 12 },
  form: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  formTitle: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  input: {
    color: Colors.textPrimary,
    fontSize: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: Spacing.sm,
  },
  langLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: Spacing.xs,
  },
  langScroll: { marginHorizontal: -Spacing.md },
  langContent: {
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    gap: 6,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  langPillActive: {
    borderColor: Colors.accentGold,
    backgroundColor: 'rgba(201,168,76,0.1)',
  },
  langFlag: { fontSize: 14 },
  langName: { color: Colors.textMuted, fontSize: 12 },
  langNameActive: { color: Colors.accentGold },
  saveButton: {
    backgroundColor: Colors.accentGold,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  saveButtonText: {
    color: '#0d0d0d',
    fontSize: 14,
    fontWeight: '700',
  },
});
