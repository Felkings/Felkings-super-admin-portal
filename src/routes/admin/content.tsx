import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  contentQuery,
  type Faq,
  type LegalPage,
  type LegalText,
  legalNames,
  updateFaqs,
  updateLegalText,
} from "@/api/settings";
import { type Confirmation, ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { errorText } from "@/components/forms/form-error";
import { Segmented } from "@/components/forms/segmented";
import { TextAreaField } from "@/components/forms/text-area-field";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { RowMenu } from "@/components/lists/row-menu";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { audiences, FaqDialog } from "@/features/settings/faq-dialog";
import { formatDate } from "@/lib/dates";
import { opening } from "@/lib/opening";

export const Route = createFileRoute("/admin/content")({
  validateSearch: z.object({
    page: z.enum(["faqs", "terms", "privacy"]).optional().catch(undefined),
  }),
  beforeLoad: ({ context: { queryClient }, cause }) => {
    if (!opening("content", cause)) return;
    queryClient.prefetchQuery(contentQuery);
  },
  component: ContentPage,
});

function ContentPage() {
  const { page = "faqs" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <RecordPage title="Terms and FAQs" query={useQuery(contentQuery)}>
      {(content) => (
        <Page
          title="Terms and FAQs"
          description="What people read in the app. Changes show the next time they open it."
        >
          <div className="mb-4 w-fit max-w-full">
            <Segmented
              label="Text"
              value={page}
              options={[
                { value: "faqs", label: "FAQs" },
                { value: "terms", label: legalNames.terms },
                { value: "privacy", label: legalNames.privacy },
              ]}
              onChange={(next) =>
                navigate({ search: { page: next === "faqs" ? undefined : next } })
              }
            />
          </div>
          {page === "faqs" ? (
            <Faqs faqs={content.faqs} />
          ) : (
            <LegalEditor
              key={`${page} ${content[page].version}`}
              page={page}
              text={content[page]}
            />
          )}
        </Page>
      )}
    </RecordPage>
  );
}

function LegalEditor({ page, text }: { page: LegalPage; text: LegalText }) {
  const [body, setBody] = useState(text.body);
  const [confirming, setConfirming] = useState(false);
  const changed = body !== text.body;
  useBlocker({
    shouldBlockFn: () => changed && !window.confirm("Leave without saving your changes?"),
    enableBeforeUnload: changed,
  });
  const name = legalNames[page];

  return (
    <div className="surface rounded-2xl p-5">
      <TextAreaField
        label={name}
        rows={18}
        className="leading-relaxed"
        hint={
          text.updatedAt
            ? `Version ${text.version}, saved ${formatDate(text.updatedAt, "time")}. Old versions are kept.`
            : "Nothing written yet. The app shows this once you save it."
        }
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <div className="mt-5 flex flex-wrap gap-2">
        <Button disabled={!changed || !body.trim()} onClick={() => setConfirming(true)}>
          Save new version
        </Button>
        {changed && (
          <Button variant="ghost" onClick={() => setBody(text.body)}>
            Undo changes
          </Button>
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          confirmation={{
            title: `Save version ${text.version + 1}?`,
            text: "Everyone sees the new text the next time they open the app.",
            submitLabel: "Save new version",
            run: () => updateLegalText(page, { title: text.title, body }),
            done: "The new version is saved.",
          }}
          refresh={["content"]}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

function Faqs({ faqs }: { faqs: Faq[] }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Faq | "new">();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const move = useMutation({
    mutationFn: updateFaqs,
    onError: (error) => toast.error(errorText(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["content"] }),
  });
  function swap(index: number, other: number) {
    const [a, b] = [faqs[index], faqs[other]];
    if (a && b) move.mutate(faqs.map((faq) => (faq === a ? b : faq === b ? a : faq)));
  }

  return (
    <>
      <div className="overflow-hidden surface rounded-2xl">
        {faqs.length === 0 && (
          <p className="px-6 py-16 text-center text-muted-foreground">No questions yet.</p>
        )}
        <ol className="divide-y">
          {faqs.map((faq, index) => (
            <li key={faq.id} className="flex items-start gap-3 px-5 py-5">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{faq.question}</h2>
                <p className="mt-1.5 whitespace-pre-line leading-relaxed">{faq.answer}</p>
                <p className="mt-2 text-muted-foreground text-xs">
                  For {(audiences[faq.audience] ?? faq.audience).toLowerCase()}
                </p>
              </div>
              <div className="flex shrink-0">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move up: ${faq.question}`}
                  disabled={index === 0 || move.isPending}
                  onClick={() => swap(index, index - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move down: ${faq.question}`}
                  disabled={index === faqs.length - 1 || move.isPending}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowDown />
                </Button>
                <RowMenu label={`Actions for ${faq.question}`}>
                  <DropdownMenuItem onSelect={() => setEditing(faq)}>Edit</DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      setConfirmation({
                        title: "Remove this question?",
                        text: faq.question,
                        submitLabel: "Remove question",
                        destructive: true,
                        run: () => updateFaqs(faqs.filter((entry) => entry.id !== faq.id)),
                        done: "The question is removed.",
                      })
                    }
                  >
                    Remove
                  </DropdownMenuItem>
                </RowMenu>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Button className="mt-4" onClick={() => setEditing("new")}>
        <Plus /> Add question
      </Button>
      {editing && (
        <FaqDialog
          faq={editing === "new" ? undefined : editing}
          faqs={faqs}
          onClose={() => setEditing(undefined)}
        />
      )}
      {confirmation && (
        <ConfirmDialog
          confirmation={confirmation}
          refresh={["content"]}
          onClose={() => setConfirmation(undefined)}
        />
      )}
    </>
  );
}
