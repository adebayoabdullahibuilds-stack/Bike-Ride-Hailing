import { MembershipRole } from "@prisma/client";

export function isEstateRoleAllowed(
  actualRole: MembershipRole | null,
  allowedRoles: readonly MembershipRole[],
): boolean {
  return actualRole !== null && allowedRoles.includes(actualRole);
}

export function getRoleHomePath(estateSlug: string, role: MembershipRole): string {
  return `/${encodeURIComponent(estateSlug)}/${role.toLowerCase()}`;
}
