import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PressScale } from '@/components/button';
import { Screen, ScreenHeader } from '@/components/screen';
import { Card, IconBubble, SectionLabel, Txt } from '@/components/ui';
import { STEP_META } from '@/features/onboarding/data';
import {
  EDITABLE_FIELD_LABEL,
  fieldDisplayValue,
  profileEditSections,
  type EditableField,
} from '@/features/onboarding/profile-edit';
import { useI18n } from '@/i18n';
import { useStudent } from '@/lib/session';
import { DetailAccent, Palette, Space } from '@/theme/tokens';

/**
 * "Profilimi Düzenle": İlk Kurulum'da ve sonradan cevaplanan bilgilerin listesi.
 * Satıra dokununca o bilgi kendi ekranında (profile-edit-field) düzenlenir.
 */
export default function ProfileEdit() {
  const router = useRouter();
  const student = useStudent();
  const { dict } = useI18n();
  const sections = profileEditSections(student.grade);

  return (
    <Screen>
      <ScreenHeader
        title={dict.profile.editProfile}
        subtitle={dict.profile.editSubtitle}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student/profile'))}
      />

      {sections.map((section) => {
        const sectionTitle =
          section.title === 'Kişisel Bilgiler'
            ? dict.profile.sectionPersonal
            : section.title === 'Odak Amacım'
              ? dict.profile.focusPurposeTitle
              : section.title === 'Hedeflerim'
                ? dict.profile.sectionGoals
                : section.title === 'Çalışma Düzenim'
                  ? dict.profile.sectionRoutine
                  : section.title === 'Çalışma Pusulam'
                    ? dict.profile.sectionCompass
                    : section.title;
        return (
          <View key={section.title} style={styles.section}>
            <SectionLabel>{sectionTitle}</SectionLabel>
            <Card style={styles.list}>
              {section.fields.map((field, index) => {
                const value = fieldDisplayValue(field, student);
                const label =
                  field === 'name'
                    ? dict.profile.fieldName
                    : field === 'grade'
                      ? dict.profile.fieldMode
                      : field === 'goal'
                        ? dict.profile.focusPurposeTitle
                        : field === 'coachTone'
                          ? dict.profile.coachToneTitle
                          : field === 'dailyHours'
                            ? dict.profile.dailyGoalTitle
                            : field === 'commitmentDuration'
                              ? dict.profile.fieldCommitment
                              : field === 'disciplineMeaning'
                                ? dict.profile.fieldDiscipline
                                : field === 'motivation'
                                  ? dict.profile.fieldMotivation
                                  : field === 'career'
                                    ? dict.profile.dreamCareer
                                    : field === 'highSchool'
                                      ? dict.profile.dreamHighSchool
                                      : field === 'university'
                                        ? dict.profile.dreamUniversity
                                        : field === 'department'
                                          ? dict.profile.dreamDepartment
                                          : EDITABLE_FIELD_LABEL[field];
                return (
                  <View key={field}>
                    {index > 0 ? <View style={styles.divider} /> : null}
                    <PressScale
                      onPress={() => router.push({ pathname: '/profile-edit-field', params: { field } })}
                      scaleTo={0.98}
                      accessibilityLabel={`${label}: ${value ?? dict.profile.notAddedYet}`}
                    >
                      <FieldRow field={field} label={label} value={value} emptyLabel={dict.profile.notAddedYet} />
                    </PressScale>
                  </View>
                );
              })}
            </Card>
          </View>
        );
      })}
    </Screen>
  );
}

function FieldRow({
  field,
  label,
  value,
  emptyLabel,
}: {
  field: EditableField;
  label: string;
  value: string | null;
  emptyLabel: string;
}) {
  return (
    <View style={styles.row}>
      <IconBubble name={STEP_META[field].icon} color={DetailAccent} size={36} />
      <View style={styles.rowText}>
        <Txt variant="tiny" color={Palette.textDim} numberOfLines={1}>
          {label}
        </Txt>
        {value ? (
          <Txt variant="bodyStrong" color={Palette.text} numberOfLines={2}>
            {value}
          </Txt>
        ) : (
          <Txt variant="body" color={Palette.textDim}>
            {emptyLabel}
          </Txt>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color={Palette.textFaint} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Space.sm,
  },
  list: {
    padding: Space.sm,
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.md,
    paddingHorizontal: Space.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Palette.border,
    marginHorizontal: Space.sm,
  },
});
