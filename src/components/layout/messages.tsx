import { type ErrorComponentProps, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

function Message({ title, text, action }: { title: string; text: string; action: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <h1 className="font-semibold text-xl">{title}</h1>
      <p className="mt-2 mb-6 text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}

export function NotFound() {
  return (
    <Message
      title="Page not found"
      text="The address may be wrong, or the page may have moved."
      action={
        <Button asChild>
          <Link to="/admin">Go to Home</Link>
        </Button>
      }
    />
  );
}

export function NotAllowed() {
  return (
    <Message
      title="You can't open this page"
      text="It's for super admins. Ask one of them if you need something from it."
      action={
        <Button asChild>
          <Link to="/admin">Go to Home</Link>
        </Button>
      }
    />
  );
}

export function PageError({ reset }: ErrorComponentProps) {
  return (
    <Message
      title="Something went wrong"
      text="This page couldn't be shown. Try again, and tell the team if it keeps happening."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
