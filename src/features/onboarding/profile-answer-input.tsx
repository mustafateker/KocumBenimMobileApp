import {
  CAREERS,
  COMMITMENT_DURATIONS,
  DEPARTMENTS,
  DISCIPLINE_MEANINGS,
  GOALS,
  HIGH_SCHOOLS,
  MOTIVATIONS,
  UNIVERSITIES,
} from '@/features/onboarding/data';
import { CheckList, GridCheckList, GridOptionList, SearchPicker } from '@/features/onboarding/parts';
import type { AnswerDraft, AnswerKey } from '@/features/onboarding/profile-edit';
import { useI18n } from '@/i18n';

type SearchKey = Extract<AnswerKey, 'goal' | 'career' | 'highSchool' | 'university' | 'department'>;

const SEARCH_PICKERS: Record<SearchKey, { options: string[]; placeholder: string; popularLabel: string }> = {
  goal: { options: GOALS, placeholder: 'Hedefini ara ya da yaz…', popularLabel: 'Örnek hedefler' },
  career: { options: CAREERS, placeholder: 'Meslek ara…', popularLabel: 'Popüler meslekler' },
  highSchool: { options: HIGH_SCHOOLS, placeholder: 'Lise ara…', popularLabel: 'Seçkin liseler' },
  university: { options: UNIVERSITIES, placeholder: 'Üniversite ara…', popularLabel: 'Popüler üniversiteler' },
  department: { options: DEPARTMENTS, placeholder: 'Bölüm ara…', popularLabel: 'Popüler bölümler' },
};

function toggled(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** Profil sorusu ekranında ve "Profilimi Düzenle"de aynı görünen cevap alanı. */
export function ProfileAnswerInput({
  step,
  draft,
  onChange,
  color,
}: {
  step: AnswerKey;
  draft: AnswerDraft;
  onChange: (patch: Partial<AnswerDraft>) => void;
  color: string;
}) {
  const { locale, dict } = useI18n();

  switch (step) {
    case 'disciplineMeaning': {
      const displayOpts = [...dict.onboarding.disciplineOptions];
      const displayValues = draft.disciplineMeaning.map((v) => {
        const idx = DISCIPLINE_MEANINGS.indexOf(v);
        return idx >= 0 ? displayOpts[idx] : v;
      });
      return (
        <CheckList
          options={displayOpts}
          values={displayValues}
          onToggle={(picked) => {
            const idx = displayOpts.indexOf(picked);
            const canonical = idx >= 0 ? DISCIPLINE_MEANINGS[idx] : picked;
            onChange({ disciplineMeaning: toggled(draft.disciplineMeaning, canonical) });
          }}
          color={color}
        />
      );
    }
    case 'motivation': {
      const displayOpts = [...dict.onboarding.motivationOptions];
      const displayValues = draft.motivation.map((v) => {
        const idx = MOTIVATIONS.indexOf(v);
        return idx >= 0 ? displayOpts[idx] : v;
      });
      return (
        <GridCheckList
          options={displayOpts}
          values={displayValues}
          onToggle={(picked) => {
            const idx = displayOpts.indexOf(picked);
            const canonical = idx >= 0 ? MOTIVATIONS[idx] : picked;
            onChange({ motivation: toggled(draft.motivation, canonical) });
          }}
        />
      );
    }
    case 'commitmentDuration': {
      const displayOpts = [...dict.onboarding.commitmentOptions];
      const idx = COMMITMENT_DURATIONS.indexOf(draft.commitmentDuration);
      const displayVal = idx >= 0 ? displayOpts[idx] : draft.commitmentDuration;
      return (
        <GridOptionList
          options={displayOpts}
          value={displayVal}
          onSelect={(picked) => {
            const pIdx = displayOpts.indexOf(picked);
            onChange({ commitmentDuration: pIdx >= 0 ? COMMITMENT_DURATIONS[pIdx] : picked });
          }}
        />
      );
    }
    default: {
      const picker = SEARCH_PICKERS[step];
      const change = (v: string) => {
        const patch: Partial<AnswerDraft> = {};
        patch[step] = v;
        onChange(patch);
      };
      return (
        <SearchPicker
          value={draft[step]}
          onChangeText={change}
          placeholder={step === 'goal' ? dict.onboarding.goalPlaceholder : picker.placeholder}
          popularLabel={step === 'goal' ? dict.onboarding.goalPopularLabel : picker.popularLabel}
          options={step === 'goal' && locale !== 'tr' ? [...dict.onboarding.purposes.slice(0, 8)] : picker.options}
          color={color}
        />
      );
    }
  }
}
