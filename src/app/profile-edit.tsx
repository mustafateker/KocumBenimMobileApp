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
import { useStudent } from '@/lib/session';
import { DetailAccent, Palette, Space } from '@/theme/tokens';

/**
 * "Profilimi Düzenle": İlk Kurulum'da ve sonradan cevaplanan bilgilerin listesi.
 * Satıra dokununca o bilgi kendi ekranında (profile-edit-field) düzenlenir.
 */
export default function ProfileEdit() {
  const router = useRouter();
  const student = useStudent();
  const sections = profileEditSections(student.grade);

  return (
    <Screen>
      <ScreenHeader
        title="Profilimi Düzenle"
        subtitle="Bilgilerini istediğin zaman güncelleyebilirsin"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student/profile'))}
      />

      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <SectionLabel>{section.title}</SectionLabel>
          <Card style={styles.list}>
            {section.fields.map((field, index) => {
              const value = fieldDisplayValue(field, student);
              return (
                <View key={field}>
                  {index > 0 ? <View style={styles.divider} /> : null}
                  <PressScale
                    onPress={() => router.push({ pathname: '/profile-edit-field', params: { field } })}
                    scaleTo={0.98}
                    accessibilityLabel={`${EDITABLE_FIELD_LABEL[field]}: ${value ?? 'eklenmedi'}`}
                  >
                    <FieldRow field={field} value={value} />
                  </PressScale>
                </View>
              );
            })}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

function FieldRow({ field, value }: { field: EditableField; value: string | null }) {
  return (
    <View style={styles.row}>
      <IconBubble name={STEP_META[field].icon} color={DetailAccent} size={36} />
      <View style={styles.rowText}>
        <Txt variant="tiny" color={Palette.textDim} numberOfLines={1}>
          {EDITABLE_FIELD_LABEL[field]}
        </Txt>
        {value ? (
          <Txt variant="bodyStrong" color={Palette.text} numberOfLines={2}>
            {value}
          </Txt>
        ) : (
          <Txt variant="body" color={Palette.textDim}>
            Henüz eklenmedi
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
