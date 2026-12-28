import { ButtonLink } from "@/components/landing/shared";
import { StatusScreen } from "@/components/shared/status-screen";

export default function NotFound() {
  return (
    <StatusScreen
      mascot="thinking"
      code="404"
      title="Page not found"
      description="The page you are looking for does not exist or has been moved."
    >
      <ButtonLink href="/">Back to home</ButtonLink>
    </StatusScreen>
  );
}
