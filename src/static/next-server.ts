// Static build only (aliased over "next/server"): the API route handlers run in the browser, and NextResponse
// is the only piece of next/server they use.
export class NextResponse extends Response {
  static json(body: unknown, init?: ResponseInit) {
    const headers = new Headers(init?.headers);
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
    return new NextResponse(JSON.stringify(body), { ...init, headers });
  }
}

export type NextRequest = Request;
