import { createFileRoute } from "@tanstack/react-router";
import { ProfileEditPage } from "../../../pages/member/profile-edit-page";
export const Route = createFileRoute("/(authenticated)/_auth/my_/edit")({ component: ProfileEditPage });
