import { displayFont } from "@/lib/fonts";
import { Envelope } from "../envelope";

export default function InviteLoading() {
  return (
    <div
      className={`${displayFont.variable} theme-public flex min-h-dvh flex-col items-center justify-center p-6 text-center`}
    >
      <Envelope>
        <span className="flex gap-2">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: `${delay}ms` }}
              className="size-2.5 rounded-full bg-plum motion-safe:animate-bounce"
            />
          ))}
        </span>
      </Envelope>
      <h1 className="mt-10 font-(family-name:--font-display) text-2xl font-semibold tracking-tight">
        Opening your invitation
      </h1>
    </div>
  );
}
