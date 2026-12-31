"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface WorkspaceLogoProps {
  name: string;
  logo?: string | null;
  color?: string;
  size?: number;
  className?: string;
}

export default function WorkspaceLogo({
  name,
  logo,
  color = "#6366f1",
  size = 64,
  className,
}: WorkspaceLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(logo) && failedSrc !== logo;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden font-semibold text-white",
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        fontSize: Math.max(12, Math.round(size * 0.38)),
      }}
    >
      {showImage ? (
        <Image
          src={logo!}
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(logo!)}
        />
      ) : (
        <span>{name.trim()[0]?.toUpperCase() || "?"}</span>
      )}
    </span>
  );
}
