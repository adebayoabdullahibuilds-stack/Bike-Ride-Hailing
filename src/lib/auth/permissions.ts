import { MembershipRole } from "@prisma/client";

const roleBySegment = new Map<string, MembershipRole>([
  ["resident", MembershipRole.RESIDENT],
  ["rider", MembershipRole.RIDER],
  ["marshal", MembershipRole.MARSHAL],
  ["admin", MembershipRole.ADMIN],
]);

export function getRoleForSegment(segment: string): MembershipRole | null {
  return roleBySegment.get(segment) ?? null;
}

export function isEstateRoleAllowed(
  actualRole: MembershipRole | null,
  allowedRoles: readonly MembershipRole[],
): boolean {
  return actualRole !== null && allowedRoles.includes(actualRole);
}

export function getRoleHomePath(estateSlug: string, role: MembershipRole): string {
  return `/${encodeURIComponent(estateSlug)}/${role.toLowerCase()}`;
}
