import { ButtonLink } from "@/components/landing/shared";
import { StatusScreen } from "@/components/shared/status-screen";

export default function UnauthorizedPage() {
  return (
    <StatusScreen
      mascot="thinking"
      title="You do not have access"
      description="This workspace does not exist, or your account is not a member of it."
    >
      <ButtonLink href="/onboarding">Go to my workspace</ButtonLink>
      <ButtonLink href="/" variant="secondary">
        Back to home
      </ButtonLink>
    </StatusScreen>
  );
}
