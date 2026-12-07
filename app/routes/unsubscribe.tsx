// /unsubscribe?token=...: opening the link only shows a confirm button, because mail scanners and link previews open
// every link in a message. The change happens on POST, from that button or an RFC 8058 List-Unsubscribe-Post one-click
// request, and repeating it changes nothing more.
import { getEnv } from "@dustinedwards/site-runtime/context";
import { PRIVATE_PAGE_HEADERS } from "@dustinedwards/site-runtime/edge-cache";
import { Link } from "capsomer/react/link";
import { ListLinkPage } from "~/components/ListLinkPage";
import { checkUnsubscribe, formToken, unsubscribe } from "~/lib/newsletter.server";
import { pageHead } from "~/lib/site";
import type { Route } from "./+types/unsubscribe";

// Each link is one reader's, so none of it is stored at the edge.
export const headers = () => PRIVATE_PAGE_HEADERS;

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: "/unsubscribe",
    title: "Leave the mailing list | Ind[ie] Gamers",
    description: "Leave the Ind[ie] Gamers mailing list.",
    noindex: true,
  });

export async function loader({ request, context }: Route.LoaderArgs) {
  return checkUnsubscribe(getEnv(context), new URL(request.url).searchParams.get("token"));
}

export async function action({ request, context }: Route.ActionArgs) {
  // RFC 8058 one-click: the token can arrive in the POST body or the query string.
  const token = new URL(request.url).searchParams.get("token") || (await formToken(request));
  return unsubscribe(getEnv(context), token);
}

const TITLES = {
  confirm: "Leave the mailing list?",
  done: "You are off the list",
  already: "You are off the list",
  invalid: "This link does not work",
};

export default function Unsubscribe({ loaderData, actionData }: Route.ComponentProps) {
  const { status, email, token } = actionData ?? loaderData;
  return (
    <ListLinkPage
      title={TITLES[status]}
      ask={
        status === "confirm"
          ? {
              question: `Stop sending Ind[ie] Gamers emails to ${email}?`,
              button: "Leave the list",
              token,
            }
          : undefined
      }
    >
      {status === "done" && <p>{email} is off the Ind[ie] Gamers mailing list.</p>}
      {status === "already" && <p>{email} is off the Ind[ie] Gamers mailing list.</p>}
      {status === "invalid" && (
        <p>
          This link is missing or does not match an address.{" "}
          <Link to="/subscribe">Join the list</Link> to sign up again.
        </p>
      )}
    </ListLinkPage>
  );
}
