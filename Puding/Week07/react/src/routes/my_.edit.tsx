import { createFileRoute } from "@tanstack/react-router";
import { ProfileEditPage } from "../pages/member/profile-edit-page";

// The trailing underscore keeps /my/edit independent of a profile layout.
export const Route = createFileRoute("/my_/edit")({ component: ProfileEditPage });
