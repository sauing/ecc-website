import "server-only";
import { cookies } from "next/headers";
import { pinLifetimeSeconds } from "./pin-crypto";

function isSecure() {
  return process.env.APP_URL?.startsWith("https://") === true;
}

function cookieName() {
  return isSecure() ? "__Host-ecc-quick-login" : "ecc-quick-login";
}

export async function readPinDevice() {
  return (await cookies()).get(cookieName())?.value;
}

export async function writePinDevice(secret: string) {
  (await cookies()).set(cookieName(), secret, {
    httpOnly: true,
    secure: isSecure(),
    sameSite: "strict",
    path: "/",
    maxAge: secret ? pinLifetimeSeconds : 0,
  });
}
