"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { WhoAreYou } from "@/components/person/WhoAreYou";
import { Alert, Button, FormField } from "@/components/ui";
import { useWallet } from "@/contexts/WalletContext";
import { succeeded } from "@/hooks/useAction";
import { fetchKYCProfile, registerKYC, submitListing } from "@/lib/contracts";
import { hashDossier } from "@/lib/dossierHash";

const INPUT =
  "h-12 w-full rounded-xl border-2 border-ink-300 bg-card px-4 text-[1.0625rem] text-text-1 aria-[invalid=true]:border-danger";

type Field = "name" | "place" | "price" | "rent" | "papers";
type Errors = Partial<Record<Field, string>>;

/** Stand-ins, so nobody has to dig up a real document to try the demo. */
const examplePapers = () => [
  new File(["Example valuation report for the demo"], "Example valuation.txt"),
  new File(["Example building inspection for the demo"], "Example inspection.txt"),
];

const isAmount = (text: string) => Number.isFinite(Number(text)) && Number(text) > 0;

export function OfferForm() {
  const { activeAccount } = useWallet();
  const [values, setValues] = useState({ name: "", place: "", price: "", rent: "" });
  const [papers, setPapers] = useState<File[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [offered, setOffered] = useState<string | null>(null);

  if (!activeAccount) {
    return (
      <WhoAreYou title="Who is selling?">Pick someone to offer the home as. Henk is the one with a house to sell.</WhoAreYou>
    );
  }
  if (offered) {
    return (
      <section>
        <h2>You offered {offered}</h2>
        <p className="mt-3 max-w-[40rem] text-text-2">
          The housing council looks at it first. If it says yes, the members vote. You can follow your
          home on the list.
        </p>
        <Button href="/fund" className="mt-6">
          See all homes
        </Button>
      </section>
    );
  }

  const set = (field: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const next: Errors = {};
    if (!values.name.trim()) next.name = "Say what kind of home it is.";
    if (!values.place.trim()) next.place = "Fill in the town or city.";
    if (!isAmount(values.price)) next.price = "Fill in a price above zero.";
    if (!isAmount(values.rent)) next.rent = "Fill in a rent above zero.";
    if (papers.length === 0) next.papers = "Add at least one paper, or use the examples.";
    setErrors(next);
    const firstWrong = (["name", "place", "price", "rent", "papers"] as const).find((f) => next[f]);
    if (firstWrong) {
      form.querySelector<HTMLElement>(`#offer-${firstWrong}`)?.focus();
      return;
    }

    setBusy(true);
    setFailed(null);
    try {
      const { address, index } = activeAccount;
      const profile = await fetchKYCProfile(address);
      if (!profile.isPropertyOwner) succeeded(await registerKYC(address, true, ["property_owner"]));
      const { dossierHash } = await hashDossier(papers);
      const title = `${values.name.trim()} — ${values.place.trim()}`;
      succeeded(await submitListing(address, Number(values.price), Number(values.rent), dossierHash, index, title));
      setOffered(values.name.trim());
    } catch (err: unknown) {
      setFailed(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="max-w-[34rem] space-y-6">
      <FormField label="What kind of home is it?" htmlFor="offer-name" error={errors.name}>
        <input
          id="offer-name"
          name="name"
          autoComplete="off"
          placeholder="Terraced house"
          value={values.name}
          onChange={set("name")}
          aria-invalid={errors.name ? true : undefined}
          className={INPUT}
        />
      </FormField>
      <FormField label="Where is it?" htmlFor="offer-place" error={errors.place}>
        <input
          id="offer-place"
          name="place"
          autoComplete="address-level2"
          placeholder="Dordrecht"
          value={values.place}
          onChange={set("place")}
          aria-invalid={errors.place ? true : undefined}
          className={INPUT}
        />
      </FormField>
      <FormField
        label="What would you like for it, in euros?"
        htmlFor="offer-price"
        hint="The members vote on this price, so you can't raise it later."
        error={errors.price}
      >
        <input
          id="offer-price"
          name="price"
          type="number"
          inputMode="numeric"
          min="1"
          value={values.price}
          onChange={set("price")}
          aria-invalid={errors.price ? true : undefined}
          className={INPUT}
        />
      </FormField>
      <FormField
        label="What do similar homes nearby rent for each month?"
        htmlFor="offer-rent"
        hint="The fund stays below this. In real life, a valuer fills it in."
        error={errors.rent}
      >
        <input
          id="offer-rent"
          name="rent"
          type="number"
          inputMode="numeric"
          min="1"
          value={values.rent}
          onChange={set("rent")}
          aria-invalid={errors.rent ? true : undefined}
          className={INPUT}
        />
      </FormField>
      <FormField
        label="The papers: a valuation and a building inspection"
        htmlFor="offer-papers"
        hint="They stay on your computer. The fund only keeps a digital fingerprint, to check later that nothing was swapped."
        error={errors.papers}
      >
        <input
          id="offer-papers"
          name="papers"
          type="file"
          multiple
          onChange={(e) => setPapers(Array.from(e.target.files ?? []))}
          className="w-full text-text-2 file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border-2 file:border-solid file:border-ink-300 file:bg-card file:px-5 file:font-bold file:text-text-1"
        />
      </FormField>
      {papers.length > 0 ? (
        <ul className="list-disc pl-5 text-text-2">
          {papers.map((file) => (
            <li key={file.name}>{file.name}</li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={() => setPapers(examplePapers())}
          className="min-h-11 font-bold underline underline-offset-4"
        >
          Use example papers
        </button>
      )}
      {failed ? (
        <Alert tone="danger" title="That didn't work">
          {failed}
        </Alert>
      ) : null}
      <div>
        <Button type="submit" loading={busy}>
          Offer this home
        </Button>
      </div>
      <p className="text-text-2">
        Rather see how it goes first?{" "}
        <Link href="/demo/seller" className="font-bold text-text-1 underline underline-offset-4">
          Follow Henk&apos;s story
        </Link>
      </p>
    </form>
  );
}
