import { parseFile } from "../parsing";
import { fresh, type Assistant, type Knowledge, type Workspace } from "./model";

const sampleFiles = [
  [
    "Company",
    "Company overview.txt",
    "Aster Vale Group is a fictional business services company with a commercial legal team, finance operations, people operations, project delivery, IT support and client services. Every department reports to the managing partner. Client matter files are restricted.",
  ],
  [
    "Legal",
    "Supply agreement.txt",
    "2026-04-01: Aster Vale signed the supply agreement with Northlake Components.\nSection 4: Northlake must deliver 1,000 replacement units by 2026-05-15.\nSection 7: Northlake must notify Aster Vale within five business days of learning about a delay. The clause is subject to the notice exceptions in the signed agreement.",
  ],
  [
    "Legal",
    "Correspondence.txt",
    "2026-05-10: Northlake reported that a supplier shortage may delay delivery.\n2026-05-19: Aster Vale disputed the delay and asked for the signed acceptance record. The signed acceptance was not included in the file.",
  ],
  [
    "Legal",
    "Delivery record.txt",
    "2026-05-18: The warehouse log records 1,000 units received. A separate acceptance record was not attached.",
  ],
  [
    "Finance",
    "Billing export.csv",
    "date,client,billed,collected\n2026-01-14,Northlake,40000,20000\n2026-01-24,Harbor Studio,50000,40000\n2026-02-03,Northlake,50000,25000\n2026-02-17,Marston Supply,45000,38000\n2026-03-05,Northlake,30000,15000\n2026-03-18,Harbor Studio,65000,49000",
  ],
  [
    "HR",
    "People handbook.txt",
    "Leave requests must be filed with the team lead at least five working days before planned leave.\nNew starters complete their handbook acknowledgement and equipment checklist in their first week.",
  ],
  [
    "Operations",
    "Delivery procedures.txt",
    "A project may be marked ready for review when the delivery log is complete and a team lead checks it.\nIf acceptance is missing, ask Client Services to confirm the contact and request the record.",
  ],
  [
    "IT",
    "IT service handbook.txt",
    "Staff request account access through the service desk. A department owner approves each request before access is granted.\nCreate a ticket for a lost device. The service desk records the incident and coordinates next steps.",
  ],
  [
    "Client Services",
    "Client intake guide.txt",
    "Confirm company name, billing contact and project scope before the kickoff meeting.\nDraft a summary for the account lead to review before sending any external message.",
  ],
] as const;

const team: Array<Pick<Assistant, "name" | "tool">> = [
  { name: "Legal", tool: "Case review" },
  { name: "Finance", tool: "Billing dashboard" },
  { name: "HR", tool: "Policy Q&A" },
  { name: "Operations", tool: "Project review" },
  { name: "IT", tool: "IT guidance" },
  { name: "Client Services", tool: "Client onboarding" },
];

export async function loadExample(): Promise<{
  space: Workspace;
  suggestions: Assistant[];
}> {
  const files = await Promise.all(
    sampleFiles.map(async ([scope, name, text]): Promise<Knowledge> => ({
      ...(await parseFile(new File([text], name))),
      scope,
      group: scope === "Legal" ? "Northlake matter" : scope,
    })),
  );
  return {
    space: {
      ...fresh(),
      company: "Aster Vale Group",
      files,
      description:
        "We serve corporate clients through six departments. Legal reviews contracts and disputes. Finance handles billing. HR manages onboarding. Operations tracks project delivery. IT supports staff. Client Services manages intake. Keep Northlake matter records restricted to Legal.",
    },
    suggestions: team.map((assistant) => ({
      ...assistant,
      id: crypto.randomUUID(),
      files: files
        .filter(
          (file) => file.scope === assistant.name || file.scope === "Company",
        )
        .map((file) => file.id),
    })),
  };
}
