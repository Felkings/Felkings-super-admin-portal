import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { download, type ExportFormat } from "@/api/export";
import { can, useSession } from "@/auth";
import { errorText } from "@/components/forms/form-error";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ExportMenuProps {
  path: string;
  /** The same filters as the list on screen, without its page. */
  filters: object;
  /** The file's name, without its ending. */
  name: string;
}

export function ExportMenu({ path, filters, name }: ExportMenuProps) {
  const save = useMutation({
    mutationFn: (format: ExportFormat) => download(path, filters, format, name),
    onError: (error) => toast.error(errorText(error)),
  });
  if (!can(useSession(), "export")) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={save.isPending}>
          <Download /> {save.isPending ? "Preparing file" : "Download"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => save.mutate("csv")}>Spreadsheet (CSV)</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => save.mutate("pdf")}>PDF to print</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
