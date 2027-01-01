import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type BookingDetails, type Override, overrideBooking } from "@/api/bookings";
import { tripsQuery } from "@/api/trips";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { errorText } from "@/components/forms/form-error";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { Skeleton } from "@/components/ui/skeleton";
import { phoneField, requiredText } from "@/features/companies/fields";
import { addDays, formatDate, today } from "@/lib/dates";
import { useIdempotencyKey } from "@/lib/idempotency";

interface DialogProps {
  booking: BookingDetails;
  onClose: () => void;
}

const reason = requiredText("Give a reason.");
const reasonHint = "Saved in the activity log. The customer is told about the change.";

function useOverride({ booking, onClose }: DialogProps, done: string) {
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  return useMutation({
    mutationFn: (body: Override) => overrideBooking(booking.id, body, keyFor(body)),
    onSuccess: () => {
      toast.success(done);
      onClose();
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["trips"] });
    },
  });
}

export function MoveDialog(props: DialogProps) {
  const { booking, onClose } = props;
  const move = useOverride(props, "The booking was moved.");
  // The trip's own day, or today when it has left already.
  const [day, setDay] = useState(() =>
    today(new Date(Math.max(Date.parse(booking.trip.departsAt), Date.now()))),
  );
  // Three days at a time: a company can have hundreds of trips, and the server sends 100 at most.
  const trips = useQuery({
    ...tripsQuery({
      companyId: booking.company.id,
      status: "scheduled",
      from: day,
      to: day && addDays(day, 2),
      limit: 100,
    }),
    enabled: day !== "",
  });
  const { register, handleSubmit, formState, resetField } = useForm({
    resolver: zodResolver(
      z.object({ tripId: z.string("Choose a trip.").min(1, "Choose a trip."), reason }),
    ),
    defaultValues: { tripId: "", reason: "" },
  });
  const { origin, destination } = booking.trip.route;
  const choices = trips.data?.items
    .filter(
      (trip) =>
        trip.id !== booking.trip.id &&
        Date.parse(trip.departsAt) > Date.now() &&
        trip.route.origin === origin &&
        trip.route.destination === destination,
    )
    .map((trip) => ({
      trip,
      free: (trip.capacity ?? 0) - trip.sold - trip.held - trip.blocked,
    }))
    .filter(({ free }) => free >= booking.passengers.length)
    .sort((a, b) => a.trip.departsAt.localeCompare(b.trip.departsAt));

  return (
    <FormDialog
      title="Move to another trip"
      description={`Free of charge, on another ${booking.company.name} bus from ${origin} to ${destination}.`}
      submitLabel="Move booking"
      busy={move.isPending}
      error={move.error}
      onSubmit={handleSubmit((values) => move.mutate({ action: "move_trip", ...values }))}
      onClose={onClose}
    >
      <TextField
        label="Leaving from"
        type="date"
        min={today()}
        value={day}
        onChange={(event) => {
          setDay(event.target.value);
          resetField("tripId");
        }}
        hint="Shows trips on this day and the two after it."
      />
      {choices?.length ? (
        <div>
          <ChoiceCards
            legend="New trip"
            choices={choices.map(({ trip, free }) => ({
              value: trip.id,
              label: formatDate(trip.departsAt, "time"),
              text: `${trip.bus?.busType ?? "No bus yet"}, ${free} seats free`,
            }))}
            {...register("tripId")}
          />
          {formState.errors.tripId && (
            <p className="mt-2 text-destructive text-xs">{formState.errors.tripId.message}</p>
          )}
        </div>
      ) : (
        <div className="rounded-lg bg-muted px-4 py-3">
          {trips.error ? (
            errorText(trips.error)
          ) : choices ? (
            "No other trip on this route has enough seats on these days. Try another day."
          ) : day ? (
            <Skeleton className="h-5" />
          ) : (
            "Choose a day."
          )}
        </div>
      )}
      <TextAreaField
        label="Reason"
        hint={reasonHint}
        rows={2}
        error={formState.errors.reason?.message}
        {...register("reason")}
      />
    </FormDialog>
  );
}

export function TravelledDialog(props: DialogProps) {
  const mark = useOverride(props, "The booking is marked as travelled.");
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(z.object({ reason })),
    defaultValues: { reason: "" },
  });
  return (
    <FormDialog
      title="Did they travel after all?"
      description="Use this when the ticket wasn't scanned but the passenger was on the bus. They can then rate the trip."
      submitLabel="Mark as travelled"
      busy={mark.isPending}
      error={mark.error}
      onSubmit={handleSubmit((values) => mark.mutate({ action: "mark_completed", ...values }))}
      onClose={props.onClose}
    >
      <TextAreaField
        label="Reason"
        hint={reasonHint}
        rows={2}
        error={formState.errors.reason?.message}
        {...register("reason")}
      />
    </FormDialog>
  );
}

export function PassengerDialog(props: DialogProps) {
  const [passenger] = props.booking.passengers;
  const save = useOverride(props, "The passenger's details were corrected.");
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(
      z.object({ name: requiredText("Enter their name."), phone: phoneField, reason }),
    ),
    defaultValues: { name: passenger?.name ?? "", phone: passenger?.phone ?? "", reason: "" },
  });
  const { errors } = formState;
  return (
    <FormDialog
      title="Correct the passenger"
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit(({ reason: why, ...details }) =>
        save.mutate({ action: "edit_passenger", passenger: details, reason: why }),
      )}
      onClose={props.onClose}
    >
      <TextField label="Name" error={errors.name?.message} {...register("name")} />
      <TextField label="Phone" type="tel" error={errors.phone?.message} {...register("phone")} />
      <TextAreaField
        label="Reason"
        hint={reasonHint}
        rows={2}
        error={errors.reason?.message}
        {...register("reason")}
      />
    </FormDialog>
  );
}
