import { MembershipRole } from "@prisma/client";
import { notFound } from "next/navigation";
import { requireEstatePageRole } from "@/lib/auth/session";
import { getResidentDashboardData } from "@/lib/resident/dashboard-data";
import { getRoleForSegment } from "@/lib/auth/permissions";
import ResidentDashboard from "./resident-dashboard";
import LogoutButton from "../../logout-button";

const roleLabels: Record<MembershipRole, string> = {
  [MembershipRole.RESIDENT]: "Resident",
  [MembershipRole.RIDER]: "Rider",
  [MembershipRole.MARSHAL]: "Marshal",
  [MembershipRole.ADMIN]: "Admin",
};

export default async function RoleHome({
  params,
}: {
  params: Promise<{ estateSlug: string; role: string }>;
}) {
  const { estateSlug, role: roleSegment } = await params;
  const role = getRoleForSegment(roleSegment);
  if (!role) {
    notFound();
  }

  const { user, membership } = await requireEstatePageRole(estateSlug, role);
  if (role === MembershipRole.RESIDENT) {
    const data = await getResidentDashboardData({
      userId: user.id,
      estateId: membership.estateId,
      estateName: membership.estate.name,
      displayName: user.displayName,
    });
    return <ResidentDashboard data={data} />;
  }

  return (
    <main className="shell">
      <section className="welcome" aria-labelledby="welcome-title">
        <p className="eyebrow">{membership.estate.name}</p>
        <h1 id="welcome-title">{roleLabels[role]} home</h1>
        <p className="intro">
          Welcome{user.displayName ? `, ${user.displayName}` : ""}.
        </p>
        <p className="status" role="status">
          Your {roleLabels[role].toLowerCase()} account is signed in. Ride features are
          not available yet.
        </p>
        <LogoutButton />
      </section>
    </main>
  );
}
