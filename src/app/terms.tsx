import { LegalScreen } from '@/components/legal-screen';
import { useI18n } from '@/i18n';
import { LEGAL_CONTENT } from '@/i18n/legal-content';

export default function Terms() {
  const { locale } = useI18n();
  const bundle = LEGAL_CONTENT[locale] ?? LEGAL_CONTENT.en;

  return (
    <LegalScreen
      title={bundle.terms.title}
      subtitle={bundle.terms.subtitle}
      updatedAt={bundle.updatedDate}
      sections={bundle.terms.sections}
    />
  );
}
