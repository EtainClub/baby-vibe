"use client";

import { TossAuthGate } from "@/components/auth/toss-auth-gate";
import LandingPage from "@/components/landing-page";

export default function TossEntry() {
  return (
    <TossAuthGate require="any">
      {(profile) => <LandingPage signedIn={Boolean(profile)} />}
    </TossAuthGate>
  );
}
