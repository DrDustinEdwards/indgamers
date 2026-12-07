// /subscribe/confirm?token=...: the link the signup mails. Opening it only checks it and shows a confirm button,
// because mail scanners and link previews open every link in a message; the subscription starts on the button's POST.
import { getEnv } from "@dustinedwards/site-runtime/context";
import { PRIVATE_PAGE_HEADERS } from "@dustinedwards/site-runtime/edge-cache";
import { Link } from "capsomer/react/link";
import { ListLinkPage } from "~/components/ListLinkPage";
import {
  checkConfirmation,
  confirmSubscription,
  formToken,
  type Confirmation,
} from "~/lib/newsletter.server";
import { pageHead } from "~/lib/site";
import type { Route } from "./+types/subscribe.confirm";

type Result = Confirmation & { token?: string };

// Each link is one reader's, so none of it is stored at the edge.
export const headers = () => PRIVATE_PAGE_HEADERS;

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: "/subscribe/confirm",
    title: "Confirm your signup | Ind[ie] Gamers",
    description: "Confirm your signup to the Ind[ie] Gamers mailing list.",
    noindex: true,
  });

export async function loader({ request, context }: Route.LoaderArgs): Promise<Result> {
  const token = new URL(request.url).searchParams.get("token");
  const result = await checkConfirmation(getEnv(context), token);
  return result.status === "confirm" && token ? { ...result, token } : result;
}

export async function action({ request, context }: Route.ActionArgs): Promise<Result> {
  return confirmSubscription(getEnv(context), await formToken(request));
}

const TITLES: Record<Result["status"], string> = {
  confirm: "Confirm your signup",
  done: "You are on the list",
  expired: "This link has expired",
  invalid: "This link does not work",
};

export default function ConfirmSubscription({ loaderData, actionData }: Route.ComponentProps) {
  const { status, email, token } = actionData ?? loaderData;
  return (
    <ListLinkPage
      title={TITLES[status]}
      ask={
        status === "confirm"
          ? {
              question: `Send news, updates and playtest invitations from Ind[ie] Gamers to ${email}?`,
              button: "Confirm signup",
              token,
            }
          : undefined
      }
    >
      {status === "done" && <p>{email} is on the Ind[ie] Gamers mailing list.</p>}
      {status === "expired" && (
        <p>
          Confirmation links work for 7 days. <Link to="/subscribe">Join the list again</Link> for a
          new link.
        </p>
      )}
      {status === "invalid" && (
        <p>
          This link is missing, already used or replaced by a newer one.{" "}
          <Link to="/subscribe">Join the list again</Link> for a new link.
        </p>
      )}
    </ListLinkPage>
  );
}
