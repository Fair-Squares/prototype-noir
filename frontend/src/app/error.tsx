"use client";

import { useEffect } from "react";
import { Page } from "@/components/shell/Page";
import { Button } from "@/components/ui";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[route error]", error);
  }, [error]);

  return (
    <Page>
      <h1>This page broke</h1>
      <p className="mt-5 max-w-[40rem] text-[1.1875rem] text-text-2">
        That&apos;s our mistake, not yours. Try it once more, or go back to the street.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button href="/" variant="secondary">
          Back to the street
        </Button>
      </div>
    </Page>
  );
}
