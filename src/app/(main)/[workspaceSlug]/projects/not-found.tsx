import Link from "next/link"
import ErrorState, {
  SECONDARY_ACTION,
} from "@/components/shared/error-state";

export default function ProjectNotFound() {
  return (
    <ErrorState
      title="Not Found"
      description="This project or task does not exist, has already been deleted, or is not part of your workspace."
    >
      <Link
        href="/"
        className={SECONDARY_ACTION}
      >
        Go to Home
      </Link>
    </ErrorState>
  );
}