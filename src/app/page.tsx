import LandingPage from "@/components/landing-page";
import TossEntry from "@/components/toss-entry";
import { getSessionUser } from "@/lib/auth/session";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { IS_TOSS_APP } from "@/lib/platform";

export default async function Home() {
  if (IS_TOSS_APP) return <TossEntry />;
  const session = isFirebaseAdminConfigured() ? await getSessionUser() : null;
  return <LandingPage signedIn={Boolean(session)} />;
}
