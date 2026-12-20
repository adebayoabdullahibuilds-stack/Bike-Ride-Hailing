import { MembershipRole } from "@prisma/client";
import { requireEstatePageRole } from "@/lib/auth/session";
import BikerDashboard from "./biker-dashboard";

export default async function BikerHome({
  params,
}: {
  params: Promise<{ estateSlug: string }>;
}) {
  const { estateSlug } = await params;
  const { membership } = await requireEstatePageRole(
    estateSlug,
    MembershipRole.RIDER,
  );

  return (
    <BikerDashboard
      estateSlug={membership.estate.slug}
      estateName={membership.estate.name}
    />
  );
}
