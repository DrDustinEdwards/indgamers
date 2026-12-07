/**
 * A fetch that draws the site's own pages in-process. The webmention hook reads the page it was told about, and a
 * Worker that fetches its own hostname while it answers a request is not sent back to itself: the publish's hook got a
 * 522 and only the retry a minute later read the page. Anything for another host goes out as usual.
 */
export function ownPagesFetch(
  origin: string,
  render: (request: Request) => Promise<Response>,
): typeof fetch {
  return ((input, init) => {
    const request = new Request(input, init);
    return request.method === "GET" && new URL(request.url).origin === origin
      ? render(request)
      : fetch(request);
  }) as typeof fetch;
}
