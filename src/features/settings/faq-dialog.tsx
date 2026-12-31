import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type Faq, updateFaqs } from "@/api/settings";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { SelectField } from "@/components/forms/select-field";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { requiredText } from "@/features/companies/fields";

export const audiences: Record<string, string> = {
  customer: "Customers",
  app: "Everyone in the app",
  portal: "Bus companies",
  both: "The app and bus companies",
  all: "Everyone",
};

const faqForm = z.object({
  question: requiredText("Write the question."),
  answer: requiredText("Write the answer."),
  audience: z.string(),
});

interface FaqDialogProps {
  /** Undefined for a new one. */
  faq: Faq | undefined;
  faqs: Faq[];
  onClose: () => void;
}

export function FaqDialog({ faq, faqs, onClose }: FaqDialogProps) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(faqForm),
    defaultValues: faq ?? { question: "", answer: "", audience: "customer" },
  });
  const save = useMutation({
    mutationFn: (values: z.infer<typeof faqForm>) =>
      updateFaqs(
        faq
          ? faqs.map((entry) => (entry.id === faq.id ? { ...entry, ...values } : entry))
          : [...faqs, values],
      ),
    onSuccess: () => {
      toast.success("The question is saved.");
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["content"] }),
  });
  const { errors } = formState;
  return (
    <FormDialog
      title={faq ? "Edit question" : "Add a question"}
      submitLabel="Save question"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextField label="Question" error={errors.question?.message} {...register("question")} />
      <TextAreaField
        label="Answer"
        rows={5}
        error={errors.answer?.message}
        {...register("answer")}
      />
      <SelectField
        label="Who sees it"
        options={Object.entries(audiences).map(([value, label]) => ({ value, label }))}
        {...register("audience")}
      />
    </FormDialog>
  );
}
