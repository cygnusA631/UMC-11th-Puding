import { createFileRoute, Navigate, Outlet, redirect } from "@tanstack/react-router";
import { useAuthStore } from "../../stores/auth-store";
import { useMe } from "../../hooks/use-me";
import { getMemberRequestError } from "../../api/api-client";

export const Route = createFileRoute("/(authenticated)/_auth")({
  beforeLoad: () => {
    if (!useAuthStore.getState().accessToken) throw redirect({ to: "/login" });
  },
  component: AuthLayout,
});

function AuthLayout() {
  const token = useAuthStore((s) => s.accessToken);
  const me = useMe();
  if (!token) return <Navigate to="/login" replace />;
  if (me.isLoading) return <p role="status" className="p-10">내 정보를 확인하고 있어요…</p>;
  if (me.isError) return <div className="p-10"><p role="alert">{getMemberRequestError(me.error).message}</p><button className="mt-4 underline" onClick={() => void me.refetch()}>다시 시도</button></div>;
  return <Outlet />;
}
