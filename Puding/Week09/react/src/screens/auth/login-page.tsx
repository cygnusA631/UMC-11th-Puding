"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "../../stores/auth-store";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLoginMutation } from "../../hooks/use-login-mutation";
import { getMemberRequestError } from "../../api/api-client";
import { AuthShell } from "./auth-shell";
import { buttonStyle, inputStyle } from "./form-styles";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const mutation = useLoginMutation();
  const submitting = useRef(false);
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  useEffect(() => { if (token) router.replace("/"); }, [token, router]);
  if (token) return null;
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length > 0;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || mutation.isPending || submitting.current) return;
    submitting.current = true;
    mutation.mutate({ email: email.trim(), password }, { onSettled: () => { submitting.current = false; } });
  }
  return <AuthShell title="로그인" description="다시 만나 반가워요. 나만의 영화 취향을 이어가요.">
    <form onSubmit={submit} noValidate className="space-y-5" aria-busy={mutation.isPending}>
      <div><label htmlFor="login-email" className="mb-2 block text-sm font-semibold">이메일</label><input id="login-email" className={inputStyle} type="email" value={email} disabled={mutation.isPending} onChange={(e) => { setEmail(e.target.value); mutation.reset(); }} autoComplete="username" /></div>
      <div><label htmlFor="login-password" className="mb-2 block text-sm font-semibold">비밀번호</label><input id="login-password" className={inputStyle} type="password" value={password} disabled={mutation.isPending} onChange={(e) => { setPassword(e.target.value); mutation.reset(); }} autoComplete="current-password" /></div>
      {mutation.isError && <p role="alert" className="text-sm text-red-700">{getMemberRequestError(mutation.error).message}</p>}
      <button className={`${buttonStyle} w-full`} disabled={!valid || mutation.isPending} type="submit">{mutation.isPending ? "로그인 중…" : "로그인"}</button>
      <p className="text-center text-xs text-[#747c8a]">아직 계정이 없나요? <Link href="/signup" className="ml-1 font-semibold text-[#3861e9] underline">회원가입</Link></p>
    </form>
  </AuthShell>;
}
