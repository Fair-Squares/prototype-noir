import { Page } from "@/components/shell/Page";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <Page>
      <h1>Nobody lives at this address</h1>
      <p className="mt-5 max-w-[40rem] text-[1.1875rem] text-text-2">
        The page doesn&apos;t exist, or it moved. The street still does.
      </p>
      <Button href="/" className="mt-8">
        Back to the street
      </Button>
    </Page>
  );
}
