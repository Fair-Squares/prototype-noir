"use client";

import { useEffect, useState } from "react";
import { Alert, DataTable, Section, type Column } from "@/components/ui";
import { fetchProperties, fetchProposals, type PropertyDeed, type Proposal } from "@/lib/contracts";
import { formatCount, formatEUR } from "@/lib/format";
import { homeTitle } from "@/lib/homes";
import { displayStatus } from "@/lib/proposalLifecycle";

interface HomeRecord {
  proposal: Proposal;
  deed: PropertyDeed | null;
}

const COLUMNS: Column<HomeRecord>[] = [
  { key: "id", header: "Proposal", render: ({ proposal }) => `#${proposal.id}` },
  { key: "home", header: "Home", render: ({ proposal }) => homeTitle(proposal).name },
  { key: "status", header: "Status", render: ({ proposal }) => displayStatus(proposal).label },
  { key: "amount", header: "Amount", align: "right", render: ({ proposal }) => formatEUR(proposal.amount) },
  {
    key: "votes",
    header: "Yes / no",
    align: "right",
    render: ({ proposal }) => `${formatCount(proposal.yesVotes)} / ${formatCount(proposal.noVotes)}`,
  },
  { key: "deed", header: "Deed", render: ({ deed }) => (deed ? `#${deed.tokenId}, ${formatEUR(deed.valuationEur)}` : "None") },
  {
    key: "hash",
    header: "Description hash",
    hideOnMobile: true,
    render: ({ proposal }) => <span className="text-caption break-all">{proposal.descHash}</span>,
  },
];

/** The votes and deeds exactly as the network records them. */
export function HomeRecords() {
  const [records, setRecords] = useState<HomeRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    Promise.all([fetchProposals(), fetchProperties()]).then(
      ([proposals, deeds]) => {
        if (!current) return;
        setRecords(
          proposals.map((proposal) => ({
            proposal,
            deed: deeds.find((d) => d.proposalId === proposal.id) ?? null,
          }))
        );
      },
      (e: unknown) => current && setError(e instanceof Error ? e.message : String(e))
    );
    return () => {
      current = false;
    };
  }, []);

  return (
    <Section title="Records per home" description="Every vote and deed as recorded, without the everyday wording.">
      {error ? (
        <Alert tone="danger" title="The records didn't load">
          {error}
        </Alert>
      ) : records ? (
        <DataTable
          columns={COLUMNS}
          rows={records}
          rowKey={({ proposal }) => String(proposal.id)}
          caption="Votes and property deeds"
          dense
        />
      ) : (
        <p className="text-text-2">Loading the records…</p>
      )}
    </Section>
  );
}
