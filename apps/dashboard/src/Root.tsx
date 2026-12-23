import { App } from "./App.tsx";
import { usePaper } from "./hooks/useRoute.ts";
import { PaperPage } from "./pages/PaperPage.tsx";

/** The dashboard, or one night's newspaper over the full window. */
export function Root() {
  const paper = usePaper();
  return paper ? <PaperPage key={paper.name} {...paper} /> : <App />;
}
