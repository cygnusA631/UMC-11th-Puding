import { MovieListPage } from "../screens/movies/movie-list-page";
import { Suspense } from "react";

export default function Page() {
  return <Suspense fallback={<p>불러오는 중…</p>}><MovieListPage /></Suspense>;
}
