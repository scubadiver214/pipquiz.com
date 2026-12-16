"use client";

import Recovery from "@/components/Recovery";

export default function PageError({ retry }: { retry: () => void }) {
  return <Recovery retry={retry} />;
}
