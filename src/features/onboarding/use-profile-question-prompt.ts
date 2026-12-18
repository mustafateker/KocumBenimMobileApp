/**
 * Uygulama açılışında kullanıcıyı tam ekran `/profile-question` akışına zorlamak
 * PostHog verilerinde geri dönen kullanıcı terkine yol açtığı için otomatik açılış
 * kapatıldı. Profil soruları artık yalnızca kullanıcı Profil / Ana Sayfa kartından
 * kendi istediğinde açılır.
 */
export function useProfileQuestionPrompt() {
  // Bilinçli no-op: mevcut call-site'ları kırmadan otomatik ekran gaspını kapatır.
}
