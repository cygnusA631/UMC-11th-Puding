import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { getMovies } from "../../api/movies/get-movies";
import { MovieGrid } from "../../components/movies/movie-grid";
import { Pagination } from "../../components/movies/pagination";
import { MovieStatus } from "../../components/movies/movie-status";
import type { Movie } from "../../types/movie";
import { getMovieErrorMessage } from "../../utils/movies/get-movie-error-message";
import { toMovieListItem } from "../../utils/movies/movie-adapter";

export function MovieListPage() {
  const { page } = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const currentPage = page ?? 1;
  const [movies, setMovies] = useState<Movie[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    setIsLoading(true);
    setErrorMessage(null);
    setMovies([]);
    setTotalPages(0);
    async function loadMovies() {
      try {
        const response = await getMovies({ page: currentPage, signal: controller.signal });
        if (!ignore) {
          setMovies(response.results.map(toMovieListItem));
          setTotalPages(Math.min(500, response.total_pages));
        }
      } catch (error) {
        if (!ignore) setErrorMessage(getMovieErrorMessage(error));
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }
    void loadMovies();
    return () => { ignore = true; controller.abort(); };
  }, [currentPage, retryCount]);

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 pt-7 pb-[72px] min-[768px]:px-10 min-[1200px]:px-20">
      <h1 className="mb-6 text-[28px] leading-tight font-bold tracking-[-1.1px] sm:text-[32px]">영화 목록</h1>
      {isLoading ? <MovieStatus loading message="영화 목록을 불러오는 중이에요." />
        : errorMessage ? <MovieStatus error message={errorMessage} onRetry={() => setRetryCount((value) => value + 1)} />
        : movies.length === 0 ? <MovieStatus message="조건에 맞는 영화가 없어요." />
        : <><MovieGrid movies={movies} /><Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={(nextPage) => { void navigate({ search: nextPage === 1 ? {} : { page: nextPage } }); }} /></>}
    </main>
  );
}
