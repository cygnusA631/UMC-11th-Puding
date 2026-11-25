import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "../../../pages/member/profile-page";
export const Route = createFileRoute("/(authenticated)/_auth/my")({ component: ProfilePage });
