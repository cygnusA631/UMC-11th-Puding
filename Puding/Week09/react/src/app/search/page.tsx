import { SearchPage } from "../../screens/movies/search-page";
import { Suspense } from "react";

export default function Page() {
  return <Suspense fallback={<p>불러오는 중…</p>}><SearchPage /></Suspense>;
}
