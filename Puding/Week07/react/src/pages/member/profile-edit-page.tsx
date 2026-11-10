import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { FormEvent } from "react";
import { buttonStyle, inputStyle, secondaryButtonStyle } from "../auth/form-styles";
import { useProfileStore } from "./profile-store";

export function ProfileEditPage() {
  const profile = useProfileStore((state) => state.profile);
  const save = useProfileStore((state) => state.save);
  const [form, setForm] = useState(profile);
  const navigate = useNavigate();
  const validNickname = form.nickname.trim().length >= 2 && form.nickname.trim().length <= 12;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) && form.email.trim().length <= 254;
  const validBio = form.bio.length <= 160;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validNickname || !validEmail || !validBio) return;
    save({ nickname: form.nickname.trim(), email: form.email.trim(), bio: form.bio.trim() });
    void navigate({ to: "/my" });
  }
  return (
    <main className="mx-auto w-full max-w-[680px] flex-1 px-5 py-12 sm:py-16">
      <Link to="/my" className="text-sm text-[#68748b] hover:text-[#3861e9]">← 내 정보로</Link>
      <h1 className="mt-5 mb-8 text-[30px] font-bold tracking-tight">내 정보 수정</h1>
      <form onSubmit={submit} noValidate className="space-y-6 rounded-2xl border border-[#e2e6ed] bg-white p-6 sm:p-9">
        <div><label htmlFor="profile-nickname" className="mb-2 block text-sm font-semibold">닉네임</label><input id="profile-nickname" className={inputStyle} value={form.nickname} onChange={(event) => setForm((current) => ({ ...current, nickname: event.target.value }))} aria-invalid={!validNickname} aria-describedby="profile-nickname-hint" autoComplete="nickname" /><p id="profile-nickname-hint" className={`mt-2 text-xs ${validNickname ? "text-[#7c8493]" : "text-[#b93434]"}`}>닉네임은 2~12자로 입력해 주세요.</p></div>
        <div><label htmlFor="profile-email" className="mb-2 block text-sm font-semibold">이메일</label><input id="profile-email" className={inputStyle} type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} aria-invalid={!validEmail} aria-describedby="profile-email-hint" autoComplete="email" /><p id="profile-email-hint" className={`mt-2 text-xs ${validEmail ? "text-[#7c8493]" : "text-[#b93434]"}`}>올바른 이메일 주소를 입력해 주세요.</p></div>
        <div><label htmlFor="profile-bio" className="mb-2 block text-sm font-semibold">자기소개</label><textarea id="profile-bio" className={`${inputStyle} min-h-32 resize-y py-3`} value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} aria-invalid={!validBio} aria-describedby="profile-bio-hint" /><p id="profile-bio-hint" className={`mt-2 text-right text-xs ${validBio ? "text-[#7c8493]" : "text-[#b93434]"}`}>{form.bio.length}/160자</p></div>
        <p className="rounded-lg bg-[#f3f5fb] p-4 text-xs leading-6 text-[#68748b]">입력값 반영을 확인하는 예시 화면이에요. 저장한 내용은 이 탭의 세션에서만 유지돼요.</p>
        <div className="flex gap-3"><Link to="/my" className={`${secondaryButtonStyle} flex-1`}>취소</Link><button className={`${buttonStyle} flex-1`} type="submit" disabled={!validNickname || !validEmail || !validBio}>저장하기</button></div>
      </form>
    </main>
  );
}
