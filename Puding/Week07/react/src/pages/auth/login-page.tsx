import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { FormEvent } from "react";
import { AuthShell } from "./auth-shell";
import { buttonStyle, inputStyle } from "./form-styles";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length > 0;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (valid) setMessage("입력한 값을 확인했어요. 실제 로그인 API는 다음 주차에서 연결해요.");
  }
  return (
    <AuthShell title="로그인" description="다시 만나 반가워요. 나만의 영화 취향을 이어가요.">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div><label htmlFor="login-email" className="mb-2 block text-sm font-semibold">이메일</label><input id="login-email" className={inputStyle} type="email" value={email} onChange={(event) => { setEmail(event.target.value); setMessage(""); }} autoComplete="username" /></div>
        <div><label htmlFor="login-password" className="mb-2 block text-sm font-semibold">비밀번호</label><input id="login-password" className={inputStyle} type="password" value={password} onChange={(event) => { setPassword(event.target.value); setMessage(""); }} autoComplete="current-password" /></div>
        <button className={`${buttonStyle} w-full`} disabled={!valid} type="submit">로그인</button>
        <p className="rounded-lg bg-[#f3f5fb] px-4 py-3 text-xs leading-5 text-[#68748b]">이번 주차는 로그인 화면 퍼블리싱 단계예요. 버튼을 눌러도 인증 요청을 보내거나 로그인 상태를 만들지 않아요.</p>
        {message && <p role="status" className="text-sm leading-6 text-[#3861e9]">{message}</p>}
        <p className="text-center text-xs text-[#747c8a]">아직 계정이 없나요? <Link to="/signup" className="ml-1 font-semibold text-[#3861e9] underline underline-offset-4">회원가입</Link></p>
      </form>
    </AuthShell>
  );
}
