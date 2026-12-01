// Static site entry for the landing page. It needs no data, so the English version is built into the HTML
// (fast first paint, link previews) and the browser re-renders it in the visitor's language.
import { BrowserPage } from "@/static/BrowserPage";
import Home from "./page";

export default async function Page() {
  return <BrowserPage k="home">{await Home()}</BrowserPage>;
}
