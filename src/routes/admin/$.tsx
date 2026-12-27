import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "@/components/layout/messages";

/** An unknown address, with the menu still around it. */
export const Route = createFileRoute("/admin/$")({ component: NotFound });
