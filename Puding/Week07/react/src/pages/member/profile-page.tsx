import { Link } from "@tanstack/react-router";
import { buttonStyle } from "../auth/form-styles";
import { useProfileStore } from "./profile-store";

export function ProfilePage() {
  const { profile, saved } = useProfileStore();
  return (
    <main className="mx-auto w-full max-w-[880px] flex-1 px-5 py-12 sm:py-16">
      <p className="mb-2 text-xs font-bold tracking-[2px] text-[#3861e9]">MY UMCINE</p>
      <div className="mb-8 flex items-center justify-between gap-4"><h1 className="text-[30px] font-bold tracking-tight">내 정보</h1><Link to="/my/edit" className={buttonStyle}>정보 수정</Link></div>
      {saved && <p role="status" className="mb-5 rounded-lg bg-[#eaf7f0] px-4 py-3 text-sm text-[#247349]">변경한 내 정보를 반영했어요.</p>}
      <section className="overflow-hidden rounded-2xl border border-[#e2e6ed] bg-white" aria-labelledby="profile-title">
        <div className="h-24 bg-gradient-to-r from-[#dce6ff] via-[#e5e9ff] to-[#f0e6fa] sm:h-32" />
        <div className="px-6 pb-8 sm:px-9"><div className="-mt-9 mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-[#3861e9] text-3xl font-bold text-white" aria-label="프로필 이미지">{profile.nickname.slice(0, 1)}</div><h2 id="profile-title" className="text-2xl font-bold">{profile.nickname}</h2><p className="mt-2 break-all text-sm text-[#747c8a]">{profile.email}</p><div className="mt-7 border-t border-[#edf0f5] pt-6"><h3 className="text-sm font-bold">자기소개</h3><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#60697a]">{profile.bio || "아직 자기소개가 없어요."}</p></div></div>
      </section>
      <p className="mt-5 text-xs leading-6 text-[#7c8493]">화면 확인용 예시 프로필이에요. 수정 내용은 현재 브라우저 탭의 세션에만 보관되며 서버에 저장되지 않아요.</p>
    </main>
  );
}
