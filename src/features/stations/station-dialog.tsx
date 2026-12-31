import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { createStation, type Station, updateStation } from "@/api/stations";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { TextField } from "@/components/forms/text-field";
import { requiredText } from "@/features/companies/fields";
import { coordinates, placed } from "./coordinates";

const stationForm = z.object({
  city: requiredText("Enter the city."),
  name: requiredText("Enter the station's name."),
  position: coordinates,
});

/** Adds a station, or edits one when `station` is given. */
export function StationDialog({ station, onClose }: { station?: Station; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(stationForm),
    defaultValues: {
      city: station?.city ?? "",
      name: station?.name ?? "",
      position: station && placed(station) ? `${station.latitude}, ${station.longitude}` : "",
    },
  });
  const save = useMutation({
    mutationFn: ({ position, ...values }: z.output<typeof stationForm>) => {
      const input = { ...values, ...position };
      return station ? updateStation(station.id, input) : createStation(input);
    },
    onSuccess: ({ city, name }) => {
      queryClient.invalidateQueries({ queryKey: ["stations"] });
      toast.success(`${city}, ${name} was saved.`);
      onClose();
    },
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={station ? `Edit ${station.city}, ${station.name}` : "Add a station"}
      submitLabel={station ? "Save changes" : "Add station"}
      busy={save.isPending}
      error={save.error}
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="City" error={errors.city?.message} {...form.register("city")} />
        <TextField label="Station" error={errors.name?.message} {...form.register("name")} />
      </div>
      <TextField
        label="Map position"
        placeholder="5.5711, -0.2131"
        hint="In Google Maps, right-click the station and click the two numbers to copy them. The app uses this for tracking and directions."
        error={errors.position?.message}
        {...form.register("position")}
      />
    </FormDialog>
  );
}
