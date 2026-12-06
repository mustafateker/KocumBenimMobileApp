import { Redirect } from 'expo-router';

/** Eski /study-plan baglantilari ve bildirimleri dogrudan alt bardaki Calisma Planim sekmesine yonlendirir. */
export default function StudyPlanRedirect() {
  return <Redirect href="/student/study-plan" />;
}
