import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { settingsQuery } from "@/api/settings";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { Button } from "@/components/ui/button";
import {
  LimitsDialog,
  MaintenanceDialog,
  PayoutDayDialog,
  PolicyDialog,
  RefundDialog,
  refundApprovals,
  SeatHoldDialog,
  SupportDialog,
  VersionsDialog,
} from "@/features/settings/dialogs";
import { dayNames, ruleSentences } from "@/features/settings/rules";
import { opening } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

export const Route = createFileRoute("/admin/settings")({
  beforeLoad: ({ context: { queryClient }, cause }) => {
    if (!opening("settings", cause)) return;
    queryClient.prefetchQuery(settingsQuery);
  },
  component: SettingsPage,
});

const dialogs = {
  hold: SeatHoldDialog,
  policy: PolicyDialog,
  refunds: RefundDialog,
  payout: PayoutDayDialog,
  support: SupportDialog,
  limits: LimitsDialog,
  versions: VersionsDialog,
  maintenance: MaintenanceDialog,
};

function SettingsPage() {
  const [open, setOpen] = useState<keyof typeof dialogs>();
  const Dialog = open && dialogs[open];
  return (
    <RecordPage title="General settings" query={useQuery(settingsQuery)}>
      {(settings) => {
        const { defaultPolicy, refundApproval, payoutSchedule, support } = settings;
        const reschedule = defaultPolicy?.reschedule;
        // Only what the server sends: a setting it doesn't know can't be changed.
        return (
          <Page title="General settings" description="How the app works for everyone.">
            <ul className="divide-y overflow-hidden surface rounded-2xl">
              <Setting title="Keeping seats during payment" onChange={() => setOpen("hold")}>
                {settings.seatHoldMinutes} minutes
              </Setting>
              {settings.maxSeatsPerBooking !== undefined &&
                settings.cancellationCutoffHours !== undefined && (
                  <Setting title="Booking limits" onChange={() => setOpen("limits")}>
                    <span className="block">
                      Up to {settings.maxSeatsPerBooking} seats in one booking
                    </span>
                    <span className="block">
                      Cancelling closes {settings.cancellationCutoffHours} hours before leaving
                    </span>
                  </Setting>
                )}
              {defaultPolicy && reschedule && (
                <Setting title="Cancelling and changing trips" onChange={() => setOpen("policy")}>
                  {ruleSentences(defaultPolicy.cancellation).map((sentence) => (
                    <span key={sentence} className="block">
                      {sentence}
                    </span>
                  ))}
                  <span className="block">
                    {reschedule.allowed
                      ? `Can move to another trip ${reschedule.maxTimes === 1 ? "once" : `${reschedule.maxTimes} times`}, at least ${reschedule.hoursBefore} hours before`
                      : "Can't move to another trip"}
                  </span>
                </Setting>
              )}
              {refundApproval && (
                <Setting title="Who approves refunds" onChange={() => setOpen("refunds")}>
                  {refundApprovals[refundApproval].label}. {refundApprovals[refundApproval].text}
                </Setting>
              )}
              {payoutSchedule && (
                <Setting title="When companies are paid" onChange={() => setOpen("payout")}>
                  Every {dayNames[payoutSchedule.day]}
                </Setting>
              )}
              {support && (
                <Setting title="How customers reach us" onChange={() => setOpen("support")}>
                  <span className="block">Phone: {formatPhone(support.phone)}</span>
                  <span className="block">WhatsApp: {formatPhone(support.whatsapp)}</span>
                  <span className="block">Email: {support.email}</span>
                </Setting>
              )}
              {settings.paystackFeePercent !== undefined && (
                <Setting title="Paystack's fee">
                  {settings.paystackFeePercent}% of each payment. Paystack sets this.
                </Setting>
              )}
              {settings.appMinVersionIos !== undefined &&
                settings.appMinVersionAndroid !== undefined && (
                  <Setting title="Oldest app version allowed" onChange={() => setOpen("versions")}>
                    <span className="block">iPhone: {settings.appMinVersionIos || "Any"}</span>
                    <span className="block">Android: {settings.appMinVersionAndroid || "Any"}</span>
                  </Setting>
                )}
              {settings.maintenanceMode !== undefined && (
                <Setting title="Pausing the app" onChange={() => setOpen("maintenance")}>
                  {settings.maintenanceMode
                    ? `The app is paused. ${settings.maintenanceMessage ?? ""}`
                    : "The app is running."}
                </Setting>
              )}
            </ul>
            {Dialog && <Dialog settings={settings} onClose={() => setOpen(undefined)} />}
          </Page>
        );
      }}
    </RecordPage>
  );
}

interface SettingProps {
  title: string;
  /** Left out for what can't be changed here. */
  onChange?: () => void;
  children: ReactNode;
}

function Setting({ title, onChange, children }: SettingProps) {
  return (
    <li className="flex items-start justify-between gap-6 p-5">
      <div className="min-w-0">
        <h2 className="font-semibold">{title}</h2>
        <div className="mt-1.5 leading-relaxed text-muted-foreground">{children}</div>
      </div>
      {onChange && (
        <Button variant="outline" size="sm" aria-label={`Change: ${title}`} onClick={onChange}>
          Change
        </Button>
      )}
    </li>
  );
}
