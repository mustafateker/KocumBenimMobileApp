import { LegalScreen } from '@/components/legal-screen';
import { useI18n } from '@/i18n';
import { LEGAL_CONTENT } from '@/i18n/legal-content';

export default function DataDisclosure() {
  const { locale } = useI18n();
  const bundle = LEGAL_CONTENT[locale] ?? LEGAL_CONTENT.en;

  return (
    <LegalScreen
      title={bundle.disclosure.title}
      subtitle={bundle.disclosure.subtitle}
      updatedAt={bundle.updatedDate}
      sections={bundle.disclosure.sections}
    />
  );
}
