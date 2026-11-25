import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-1 items-start justify-center px-5 py-12 sm:py-16">
      <section className="w-full max-w-[460px] rounded-2xl border border-[#e2e6ed] bg-white px-6 py-8 shadow-[0_8px_35px_#1a2b5510] sm:px-9 sm:py-10" aria-labelledby="auth-heading">
        <Link to="/" className="mb-7 inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#3861e9]">
          <span aria-hidden="true">◈</span> UM CINE
        </Link>
        <h1 id="auth-heading" className="text-[28px] font-bold tracking-tight text-[#17181c]">{title}</h1>
        <p className="mt-2 mb-8 text-sm leading-6 text-[#747c8a]">{description}</p>
        {children}
      </section>
    </main>
  );
}
