// Static site entry: one prebuilt page serves every id (the host rewrites /…/<id>/ to /…/_/), and the
// page reads the real id from the address bar.
import { BrowserPage } from "@/static/BrowserPage";

export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function Page() {
  return <BrowserPage k="order" />;
}
