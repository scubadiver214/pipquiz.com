import http from "node:http";
import { isIP } from "node:net";

// shortcut: a private-network peer may name the client, a second service on that network can pick a rate-limit bucket
export function clientAddress(peer: string | undefined, realIp: string | undefined): string | undefined {
  const socket = normalize(peer);
  if (!socket) return undefined;
  if (isPrivate(socket)) {
    const real = normalize(realIp);
    if (real) return real;
  }
  return socket;
}

function normalize(value: string | undefined): string | undefined {
  const first = value?.split(",")[0]?.trim();
  if (!first || isIP(first) === 0) return undefined;
  const mapped = first.toLowerCase().startsWith("::ffff:") ? first.slice(7) : first;
  return isIP(mapped) ? mapped : first;
}

function isPrivate(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80:");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

type Emit = (this: http.Server, event: string, ...args: unknown[]) => boolean;

export function installClientIp(): void {
  const proto = http.Server.prototype as http.Server & { emit: Emit & { patched?: boolean } };
  if (proto.emit.patched) return;
  const original = proto.emit;
  const patched: Emit & { patched?: boolean } = function (this: http.Server, event, ...args) {
    if (event === "request") {
      const req = args[0] as http.IncomingMessage;
      const real = req.headers["x-real-ip"];
      const client = clientAddress(req.socket?.remoteAddress, Array.isArray(real) ? real[0] : real);
      if (client) req.headers["x-forwarded-for"] = client;
    }
    return original.call(this, event, ...args);
  };
  patched.patched = true;
  proto.emit = patched;
}
