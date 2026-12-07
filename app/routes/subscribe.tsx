import { data } from "react-router";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { PRIVATE_PAGE_HEADERS } from "@dustinedwards/site-runtime/edge-cache";
import { Link } from "capsomer/react/link";
import { NewsletterSignup, type NewsletterState } from "capsomer/react/newsletter-signup";
// The sign-up's own styles and the parts it is built from: the field, the status glyph, the alert that says the answer.
import "capsomer/field.css";
import "capsomer/status.css";
import "capsomer/banner.css";
import "capsomer/form-status.css";
import "capsomer/newsletter-signup.css";
import { signup } from "~/lib/newsletter.server";
import { pageHead } from "~/lib/site";
import type { Route } from "./+types/subscribe";

// A form's answer is for the person who posted it, so none of this route is stored at the edge.
export const headers = () => PRIVATE_PAGE_HEADERS;

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: "/subscribe",
    title: "Join the mailing list | Ind[ie] Gamers",
    description:
      "Join the Ind[ie] Gamers mailing list for news, updates and playtest invitations from the studio.",
  });

export async function action({ request, context }: Route.ActionArgs) {
  const { state, status } = await signup(getEnv(context), request);
  return data(state, { status });
}

/** The sign-up form alone, posting to /subscribe with no script: also for the home page and the footer. */
export function SubscribeForm({ compact, state }: { compact?: boolean; state?: NewsletterState }) {
  return (
    <NewsletterSignup
      action="/subscribe"
      title={compact ? "Join the mailing list" : "Your email address"}
      plain={compact}
      state={state}
      consent={
        <>
          I agree to get news, updates and playtest invitations from Ind[ie] Gamers by email and
          accept the <Link to="/privacy">privacy policy</Link>.
        </>
      }
    />
  );
}

export default function Subscribe({ actionData }: Route.ComponentProps) {
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">Join the mailing list</h1>
      <p>You get news, updates and playtest invitations from the studio.</p>
      <SubscribeForm state={actionData} />
    </section>
  );
}
