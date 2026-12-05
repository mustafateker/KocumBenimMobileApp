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
  switch (step) {
    case 'disciplineMeaning':
      return (
        <CheckList
          options={DISCIPLINE_MEANINGS}
          values={draft.disciplineMeaning}
          onToggle={(v) => onChange({ disciplineMeaning: toggled(draft.disciplineMeaning, v) })}
          color={color}
        />
      );
    case 'motivation':
      return (
        <GridCheckList
          options={MOTIVATIONS}
          values={draft.motivation}
          onToggle={(v) => onChange({ motivation: toggled(draft.motivation, v) })}
        />
      );
    case 'commitmentDuration':
      return (
        <GridOptionList
          options={COMMITMENT_DURATIONS}
          value={draft.commitmentDuration}
          onSelect={(v) => onChange({ commitmentDuration: v })}
        />
      );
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
          placeholder={picker.placeholder}
          popularLabel={picker.popularLabel}
          options={picker.options}
          color={color}
        />
      );
    }
  }
}
