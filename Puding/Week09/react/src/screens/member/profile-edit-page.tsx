"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMe } from "../../hooks/use-me";
import { useUpdateMeMutation } from "../../hooks/use-update-me-mutation";
import { getMemberRequestError } from "../../api/api-client";
import { buttonStyle, inputStyle, secondaryButtonStyle } from "../auth/form-styles";

export function ProfileEditPage() {
  const me = useMe();
  return me.data ? <ProfileForm email={me.data.email} initialNickname={me.data.nickname} /> : null;
}
function ProfileForm({ email, initialNickname }: { email: string; initialNickname: string }) {
  const [nickname, setNickname] = useState(initialNickname);
  const mutation = useUpdateMeMutation();
  const locked = useRef(false);
  const valid = nickname.trim().length >= 2 && nickname.trim().length <= 12;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || mutation.isPending || locked.current) return;
    locked.current = true;
    mutation.mutate({ nickname: nickname.trim() }, { onSettled: () => { locked.current = false; } });
  }
  return <main className="mx-auto w-full max-w-[680px] flex-1 px-5 py-12">
    <Link href="/my" className="text-sm text-[#68748b]">← 마이페이지</Link><h1 className="mt-5 mb-8 text-3xl font-bold">내 정보 수정</h1>
    <form onSubmit={submit} noValidate className="space-y-6 rounded-2xl border border-[#e2e6ed] p-7" aria-busy={mutation.isPending}>
      <div><label htmlFor="profile-email" className="mb-2 block text-sm font-semibold">이메일</label><input id="profile-email" className={inputStyle} value={email} readOnly /><p className="mt-2 text-xs text-[#68748b]">이메일은 변경할 수 없어요.</p></div>
      <div><label htmlFor="profile-nickname" className="mb-2 block text-sm font-semibold">닉네임</label><input id="profile-nickname" className={inputStyle} value={nickname} disabled={mutation.isPending} onChange={(e) => { setNickname(e.target.value); mutation.reset(); }} aria-invalid={!valid} aria-describedby="nickname-hint" /><p id="nickname-hint" className="mt-2 text-xs text-[#68748b]">닉네임은 2~12자로 입력해 주세요.</p></div>
      {mutation.isError && <p role="alert" className="text-sm text-red-700">{getMemberRequestError(mutation.error).message}</p>}
      {mutation.isSuccess && <p role="status" className="text-sm text-green-700">내 정보를 수정했어요. 헤더와 마이페이지에도 새 닉네임이 반영돼요.</p>}
      <div className="flex gap-3"><Link href="/my" className={`${secondaryButtonStyle} flex-1`}>돌아가기</Link><button className={`${buttonStyle} flex-1`} type="submit" disabled={!valid || mutation.isPending}>{mutation.isPending ? "저장 중…" : "저장하기"}</button></div>
    </form>
  </main>;
}
