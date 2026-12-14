import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/feedback";
import { ProfileForm } from "@/components/profile/profile-form";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@backend/modules/users/profile.service";

export const metadata: Metadata = { title: "Mi perfil" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  const profile = await getProfile(user.id);
  return (
    <div className="space-y-8">
      <PageHeader title="Mi perfil" description={`Cuenta: ${profile.email}`} />
      <AvatarUploader fullName={profile.fullName} hasAvatar={!!profile.profile?.avatarKey} />
      <ProfileForm
        defaults={{
          fullName: profile.fullName,
          phone: profile.profile?.phone ?? "",
          district: profile.profile?.district ?? "",
          position: profile.profile?.position ?? null,
          dominantFoot: profile.profile?.dominantFoot ?? null,
          skillLevel: profile.profile?.skillLevel ?? null,
        }}
      />
    </div>
  );
}
