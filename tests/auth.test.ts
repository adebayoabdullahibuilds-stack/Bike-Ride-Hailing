import { afterEach, describe, expect, it } from "vitest";
import {
  createOtpHash,
  getOtpExpiry,
  isOtpValid,
} from "../src/lib/auth/otp";
import {
  requestOtpSchema,
  verifyOtpSchema,
} from "../src/lib/auth/validation";
import {
  createSessionToken,
  readSessionToken,
} from "../src/lib/auth/session";
import { MembershipRole } from "@prisma/client";
import {
  getRoleHomePath,
  isEstateRoleAllowed,
} from "../src/lib/auth/permissions";

const originalOtpHashSecret = process.env.OTP_HASH_SECRET;
const originalSessionSecret = process.env.SESSION_SECRET;

afterEach(() => {
  if (originalOtpHashSecret === undefined) {
    delete process.env.OTP_HASH_SECRET;
  } else {
    process.env.OTP_HASH_SECRET = originalOtpHashSecret;
  }
  if (originalSessionSecret === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = originalSessionSecret;
  }
});

describe("phone OTP validation", () => {
  it("accepts E.164 numbers and rejects local-format numbers", () => {
    expect(requestOtpSchema.safeParse({ phone: "+2348012345678" }).success).toBe(true);
    expect(requestOtpSchema.safeParse({ phone: "08012345678" }).success).toBe(false);
  });

  it("requires exactly six digits for verification", () => {
    expect(
      verifyOtpSchema.safeParse({ phone: "+2348012345678", code: "004291" }).success,
    ).toBe(true);
    expect(
      verifyOtpSchema.safeParse({ phone: "+2348012345678", code: "4291" }).success,
    ).toBe(false);
  });

  it("accepts a matching unexpired code only below the attempt limit", () => {
    process.env.OTP_HASH_SECRET = "test-secret-with-more-than-thirty-two-characters";
    const now = new Date("2026-01-01T10:00:00.000Z");
    const challenge = {
      phone: "+2348012345678",
      codeHash: createOtpHash("+2348012345678", "004291"),
      expiresAt: getOtpExpiry(now),
      attempts: 0,
    };

    expect(isOtpValid(challenge, "004291", now)).toBe(true);
    expect(isOtpValid(challenge, "004292", now)).toBe(false);
    expect(isOtpValid({ ...challenge, attempts: 5 }, "004291", now)).toBe(false);
    expect(isOtpValid(challenge, "004291", new Date(now.getTime() + 5 * 60 * 1000))).toBe(false);
  });
});

describe("signed sessions", () => {
  it("accepts a valid session and rejects tampered or expired tokens", () => {
    process.env.SESSION_SECRET = "test-session-secret-with-more-than-thirty-two-characters";
    const now = Date.parse("2026-01-01T10:00:00.000Z");
    const token = createSessionToken("user-123", now);

    expect(readSessionToken(token, now)?.sub).toBe("user-123");
    expect(readSessionToken(`${token}x`, now)).toBeNull();
    expect(readSessionToken(token, now + 7 * 24 * 60 * 60 * 1000)).toBeNull();
  });
});

describe("estate role permissions", () => {
  it("allows only roles explicitly granted for the estate action", () => {
    expect(isEstateRoleAllowed(MembershipRole.ADMIN, [MembershipRole.ADMIN])).toBe(true);
    expect(isEstateRoleAllowed(MembershipRole.RESIDENT, [MembershipRole.ADMIN])).toBe(false);
    expect(isEstateRoleAllowed(null, [MembershipRole.ADMIN])).toBe(false);
    expect(isEstateRoleAllowed(MembershipRole.MARSHAL, [MembershipRole.MARSHAL])).toBe(true);
  });

  it("builds a separate estate-scoped home route for each role", () => {
    expect(getRoleHomePath("sample-estate", MembershipRole.RESIDENT))
      .toBe("/sample-estate/resident");
    expect(getRoleHomePath("sample-estate", MembershipRole.RIDER))
      .toBe("/sample-estate/rider");
    expect(getRoleHomePath("sample-estate", MembershipRole.MARSHAL))
      .toBe("/sample-estate/marshal");
    expect(getRoleHomePath("sample-estate", MembershipRole.ADMIN))
      .toBe("/sample-estate/admin");
  });
});
