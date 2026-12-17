import { NextRequest, NextResponse } from "next/server";

const PROFILE_COOKIE = "lt_profile";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateProfileId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let token = "";
  for (let i = 0; i < bytes.length; i++) {
    token += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `PRF-${token}`;
}

export function middleware(request: NextRequest) {
  const existing = request.cookies.get(PROFILE_COOKIE)?.value;
  const profileId =
    existing && /^PRF-[A-Z0-9]{6}$/.test(existing)
      ? existing
      : generateProfileId();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-profile-id", profileId);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (!existing || existing !== profileId) {
    response.cookies.set(PROFILE_COOKIE, profileId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!admin(?:/|$)|api(?:/|$)|_next(?:/|$)|icon\\.svg$|favicon\\.ico$|robots\\.txt$).*)",
  ],
};
