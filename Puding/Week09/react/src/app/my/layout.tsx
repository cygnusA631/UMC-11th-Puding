"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuthStore } from "../../stores/auth-store";
import { useMe } from "../../hooks/use-me";
import { getMemberRequestError } from "../../api/api-client";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.accessToken);
  const me = useMe();
  const router = useRouter();
  useEffect(() => { if (!token) router.replace("/login"); }, [router, token]);
  if (!token) return null;
  if (me.isLoading) return <p role="status" className="p-10">내 정보를 확인하고 있어요…</p>;
  if (me.isError) return <div className="p-10"><p role="alert">{getMemberRequestError(me.error).message}</p><button className="mt-4 underline" onClick={() => void me.refetch()}>다시 시도</button></div>;
  return children;
}
