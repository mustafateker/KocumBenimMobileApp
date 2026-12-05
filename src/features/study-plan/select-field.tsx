import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { foldTurkish } from '@/lib/maarif-curriculum';
import { Accent, Border, Font, Palette, Radius, Space } from '@/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type SelectSection = { key: string; title?: string; options: string[] };

/** Bu kadardan uzun listelerde arama kutusu çıkar. */
const SEARCH_THRESHOLD = 10;

/**
 * Plan sayfasındaki açılır liste: dokununca seçenekler alanın hemen altında
 * açılır (iç içe modal yok). Uzun konu listelerinde arama kutusu vardır.
 */
export function SelectField({
  label,
  placeholder,
  value,
  sections,
  open,
  disabled,
  icon,
  onToggle,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string | null;
  sections: SelectSection[];
  open: boolean;
  disabled?: boolean;
  icon?: IconName;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const optionCount = sections.reduce((sum, s) => sum + s.options.length, 0);

  const filtered = useMemo(() => {
    const q = foldTurkish(query.trim());
    if (!q) return sections;
    return sections
      .map((s) => ({ ...s, options: s.options.filter((o) => foldTurkish(o).includes(q)) }))
      .filter((s) => s.options.length > 0);
  }, [query, sections]);

  return (
    <View style={styles.field}>
      <Txt variant="smallStrong" color={Palette.text}>
        {label}
      </Txt>
      <PressScale onPress={onToggle} disabled={disabled} scaleTo={0.98}>
        <View style={[styles.trigger, open && styles.triggerOpen, disabled && styles.triggerDisabled]}>
          {icon ? <Ionicons name={icon} size={16} color={value ? Accent : Palette.textFaint} /> : null}
          <Txt
            variant={value ? 'bodyStrong' : 'body'}
            color={value ? Palette.text : Palette.textFaint}
            style={styles.flex}
            numberOfLines={1}
          >
            {value ?? placeholder}
          </Txt>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={Palette.textDim} />
        </View>
      </PressScale>

      {open ? (
        <View style={styles.panel}>
          {optionCount > SEARCH_THRESHOLD ? (
            <View style={styles.search}>
              <Ionicons name="search" size={15} color={Palette.textFaint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Ara"
                placeholderTextColor={Palette.textFaint}
                style={styles.searchInput}
                autoCorrect={false}
              />
            </View>
          ) : null}
          <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {filtered.length === 0 ? (
              <Txt variant="small" color={Palette.textDim} style={styles.empty}>
                Sonuç yok
              </Txt>
            ) : (
              filtered.map((section) => (
                <View key={section.key}>
                  {section.title ? (
                    <Txt variant="tiny" color={Palette.textFaint} style={styles.sectionTitle}>
                      {section.title.toLocaleUpperCase('tr-TR')}
                    </Txt>
                  ) : null}
                  {section.options.map((option) => {
                    const selected = option === value;
                    return (
                      <PressScale
                        key={`${section.key}-${option}`}
                        onPress={() => {
                          setQuery('');
                          onChange(option);
                        }}
                        scaleTo={0.98}
                      >
                        <View style={[styles.option, selected && styles.optionSelected]}>
                          <Txt
                            variant={selected ? 'smallStrong' : 'small'}
                            color={selected ? Accent : Palette.text}
                            style={styles.flex}
                          >
                            {option}
                          </Txt>
                          {selected ? <Ionicons name="checkmark" size={16} color={Accent} /> : null}
                        </View>
                      </PressScale>
                    );
                  })}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  field: {
    gap: Space.sm,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    height: 48,
    paddingHorizontal: Space.md,
    borderRadius: Radius.md,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.bg,
  },
  triggerOpen: {
    borderColor: Accent,
  },
  triggerDisabled: {
    opacity: 0.5,
  },
  panel: {
    borderRadius: Radius.md,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    overflow: 'hidden',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    margin: Space.sm,
    marginBottom: 0,
    paddingHorizontal: Space.sm,
    height: 38,
    borderRadius: Radius.sm,
    backgroundColor: Palette.surfaceHi,
  },
  searchInput: {
    flex: 1,
    color: Palette.text,
    fontFamily: Font.regular,
    fontSize: 14,
    paddingVertical: 0,
  },
  list: {
    maxHeight: 264,
  },
  sectionTitle: {
    letterSpacing: 0.6,
    paddingHorizontal: Space.md,
    paddingTop: Space.sm,
    paddingBottom: 2,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.md,
    paddingVertical: 11,
  },
  optionSelected: {
    backgroundColor: Palette.surfaceHi,
  },
  empty: {
    padding: Space.md,
  },
});
