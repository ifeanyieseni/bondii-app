import { InstallPrompt } from "@/components/install/InstallPrompt";
import { OnboardingCarousel } from "@/components/onboarding/OnboardingCarousel";

export default function Page() {
  return (
    <div className="bg-black">
      <div className="mx-auto w-full max-w-md">
        <OnboardingCarousel />
      </div>
      <InstallPrompt />
    </div>
  );
}