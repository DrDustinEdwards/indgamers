// The page a mailing list link opens (/subscribe/confirm, /unsubscribe): a title, and while the link still waits for
// its answer, the question and the one button that answers it. Opening the link changes nothing; the button posts.
import { Button } from "capsomer/react/button";
import type { ReactNode } from "react";

export function ListLinkPage({
  title,
  ask,
  children,
}: {
  title: string;
  /** Set while the link waits: what the button does, in the reader's words, and the token it posts. */
  ask?: { question: string; button: string; token?: string | null };
  children?: ReactNode;
}) {
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">{title}</h1>
      {ask && (
        <>
          <p>{ask.question}</p>
          <form method="post">
            <input type="hidden" name="token" value={ask.token ?? ""} />
            <Button type="submit" variant="primary">
              {ask.button}
            </Button>
          </form>
        </>
      )}
      {children}
    </section>
  );
}
