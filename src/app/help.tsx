import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { NeonButton, PressScale } from '@/components/button';
import { Screen, ScreenHeader } from '@/components/screen';
import { Card, IconBubble, SectionLabel, Txt } from '@/components/ui';
import { fmt, useI18n } from '@/i18n';
import { HELP_FAQS, type HelpFaqCategory } from '@/i18n/help-faqs';
import { mailtoWithSubject, SUPPORT_EMAIL } from '@/lib/legal-constants';
import { useSession } from '@/lib/session';
import { isNoExamStudent } from '@/lib/student-mode';
import {
  Accent,
  Border,
  DetailAccent,
  Palette,
  Radius,
  Space,
  pillRadius,
} from '@/theme/tokens';

type FaqCategory = 'all' | HelpFaqCategory;

export default function Help() {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const { user } = useSession();
  const noExam = isNoExamStudent(user?.grade);
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('xp-sources');

  const categoryNames = useMemo<Record<HelpFaqCategory, string>>(
    () => ({
      level: dict.help.catLevel,
      focus: dict.help.catFocus,
      questions: dict.help.catQuestions,
      curriculum: dict.help.catCurriculum,
      account: dict.help.catAccount,
    }),
    [dict.help]
  );

  const categories = useMemo(() => {
    const all: {
      key: FaqCategory;
      label: string;
      icon: React.ComponentProps<typeof Ionicons>['name'];
    }[] = [
      { key: 'all', label: dict.help.catAll, icon: 'grid-outline' },
      { key: 'level', label: dict.help.catLevel, icon: 'trophy-outline' },
      { key: 'focus', label: dict.help.catFocus, icon: 'timer-outline' },
      { key: 'questions', label: dict.help.catQuestions, icon: 'help-circle-outline' },
      { key: 'curriculum', label: dict.help.catCurriculum, icon: 'book-outline' },
      { key: 'account', label: dict.help.catAccount, icon: 'shield-checkmark-outline' },
    ];
    return noExam ? all.filter((c) => c.key !== 'questions') : all;
  }, [dict.help, noExam]);

  const localeFaqs = useMemo(() => {
    const list = HELP_FAQS[locale] ?? HELP_FAQS.en;
    return noExam ? list.filter((f) => !f.examOnly) : list;
  }, [locale, noExam]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return localeFaqs.filter((faq) => {
      const matchesCategory =
        selectedCategory === 'all' || faq.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q)
      );
    });
  }, [localeFaqs, selectedCategory, searchQuery]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/student');
    }
  }, [router]);

  return (
    <Screen tint={Accent}>
      <ScreenHeader
        title={dict.help.title}
        subtitle={dict.help.subtitle}
        onBack={handleBack}
      />

      {/* Arama Alani */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={Palette.textDim} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={dict.help.searchPlaceholder}
          placeholderTextColor={Palette.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 ? (
          <PressScale onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={Palette.textFaint} />
          </PressScale>
        ) : null}
      </View>

      {/* Kategori Filtre Haplari */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        {categories.map((cat) => {
          const active = selectedCategory === cat.key;
          return (
            <PressScale
              key={cat.key}
              onPress={() => setSelectedCategory(cat.key)}
              scaleTo={0.96}
            >
              <View style={[styles.categoryChip, active && styles.categoryChipActive]}>
                <Ionicons
                  name={cat.icon}
                  size={14}
                  color={active ? '#FFFFFF' : Palette.textDim}
                />
                <Txt
                  variant="smallStrong"
                  color={active ? '#FFFFFF' : Palette.textDim}
                >
                  {cat.label}
                </Txt>
              </View>
            </PressScale>
          );
        })}
      </ScrollView>

      {/* SSS Bolumu */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <SectionLabel>{dict.help.faqSectionTitle}</SectionLabel>
          <View style={styles.countBadge}>
            <Txt variant="tiny" color={DetailAccent}>
              {fmt(dict.help.faqCount, { n: filteredFaqs.length })}
            </Txt>
          </View>
        </View>

        {filteredFaqs.length === 0 ? (
          <Card style={styles.emptyCard}>
            <IconBubble name="search-outline" color={DetailAccent} size={48} />
            <Txt variant="bodyStrong">{dict.help.noResultsTitle}</Txt>
            <Txt variant="small" color={Palette.textDim} style={styles.emptyText}>
              {dict.help.noResultsSub}
            </Txt>
          </Card>
        ) : (
          <Card style={styles.faqCard}>
            {filteredFaqs.map((faq, i) => {
              const open = openId === faq.id;
              return (
                <View key={faq.id}>
                  <PressScale
                    onPress={() => setOpenId(open ? null : faq.id)}
                    scaleTo={0.99}
                  >
                    <View style={styles.faqRow}>
                      <View style={styles.faqTitleWrap}>
                        <View style={styles.faqCategoryPill}>
                          <Txt variant="tiny" color={DetailAccent}>
                            {categoryNames[faq.category]}
                          </Txt>
                        </View>
                        <Txt variant="bodyStrong" style={styles.faqQuestion}>
                          {faq.question}
                        </Txt>
                      </View>
                      <View
                        style={[
                          styles.chevronBox,
                          open && styles.chevronBoxOpen,
                        ]}
                      >
                        <Ionicons
                          name={open ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={open ? DetailAccent : Palette.textFaint}
                        />
                      </View>
                    </View>
                  </PressScale>
                  {open ? (
                    <View style={styles.faqAnswerBox}>
                      <Txt variant="small" color={Palette.textDim} style={styles.faqAnswer}>
                        {faq.answer}
                      </Txt>
                    </View>
                  ) : null}
                  {i < filteredFaqs.length - 1 ? <View style={styles.divider} /> : null}
                </View>
              );
            })}
          </Card>
        )}
      </View>

      {/* Bize Ulas */}
      <View style={styles.section}>
        <SectionLabel>{dict.help.contactSectionTitle}</SectionLabel>
        <Card style={styles.contactCard}>
          <IconBubble name="mail-outline" color={DetailAccent} size={48} />
          <View style={styles.flex}>
            <Txt variant="bodyStrong">{dict.help.contactTitle}</Txt>
            <Txt variant="small" color={Palette.textDim} style={styles.contactSub}>
              {fmt(dict.help.contactSub, { email: SUPPORT_EMAIL })}
            </Txt>
          </View>
        </Card>
        <NeonButton
          label={dict.help.contactBtn}
          icon="mail"
          color={Accent}
          full
          onPress={() => Linking.openURL(mailtoWithSubject(dict.help.contactEmailSubject))}
        />
      </View>

      {/* Hesabimi Silmek Istiyorum */}
      <View style={styles.section}>
        <SectionLabel>{dict.help.deleteSectionTitle}</SectionLabel>
        <Card style={styles.deleteCard}>
          <Txt variant="small" color={Palette.textDim} style={styles.deleteIntro}>
            {dict.help.deleteIntro}
          </Txt>

          <View style={styles.step}>
            <IconBubble name="trash-outline" color={DetailAccent} size={36} />
            <View style={styles.flex}>
              <Txt variant="smallStrong">{dict.help.deleteInAppTitle}</Txt>
              <Txt variant="small" color={Palette.textDim}>
                {dict.help.deleteInAppDesc}
              </Txt>
            </View>
          </View>

          <View style={styles.step}>
            <IconBubble name="mail-open-outline" color={DetailAccent} size={36} />
            <View style={styles.flex}>
              <Txt variant="smallStrong">{dict.help.deleteByEmailTitle}</Txt>
              <Txt variant="small" color={Palette.textDim}>
                {fmt(dict.help.deleteByEmailDesc, { email: SUPPORT_EMAIL })}
              </Txt>
            </View>
          </View>

          <NeonButton
            label={dict.help.deleteEmailBtn}
            icon="mail"
            color={Palette.pink}
            full
            onPress={() => Linking.openURL(mailtoWithSubject(dict.help.deleteEmailSubject))}
          />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: {
    gap: Space.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: pillRadius(20),
    backgroundColor: 'rgba(251, 174, 117, 0.14)',
    borderWidth: Border.thin,
    borderColor: 'rgba(251, 174, 117, 0.28)',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    borderWidth: 1,
    borderColor: Palette.border,
    height: 48,
    shadowColor: '#2D2B52',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Palette.text,
    paddingVertical: 0,
  },
  categoryScroll: {
    gap: Space.xs,
    paddingVertical: Space.xs,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: pillRadius(32),
    borderWidth: 1,
    borderColor: 'rgba(58, 57, 103, 0.12)',
    backgroundColor: '#FFFFFF',
  },
  categoryChipActive: {
    borderColor: DetailAccent,
    backgroundColor: DetailAccent,
  },
  faqCard: {
    padding: Space.sm,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
    shadowColor: '#2D2B52',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 2,
    gap: 0,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Space.md,
    paddingVertical: Space.md,
    paddingHorizontal: Space.sm,
  },
  faqTitleWrap: {
    flex: 1,
    gap: 4,
  },
  faqCategoryPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: pillRadius(18),
    backgroundColor: 'rgba(251, 174, 117, 0.12)',
  },
  faqQuestion: {
    lineHeight: 22,
  },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  chevronBoxOpen: {
    backgroundColor: 'rgba(251, 174, 117, 0.16)',
  },
  faqAnswerBox: {
    paddingHorizontal: Space.sm,
    paddingBottom: Space.md,
    paddingTop: Space.xs,
  },
  faqAnswer: {
    lineHeight: 22,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.border,
  },
  emptyCard: {
    padding: Space.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
  },
  emptyText: {
    textAlign: 'center',
    lineHeight: 20,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
    padding: Space.lg,
  },
  contactSub: {
    lineHeight: 20,
    marginTop: 2,
  },
  deleteCard: {
    gap: Space.md,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: '#FFFFFF',
    padding: Space.lg,
  },
  deleteIntro: {
    lineHeight: 20,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.md,
  },
});
