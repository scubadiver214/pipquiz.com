import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { clientAddress, installClientIp } from "./clientIp";

describe("clientAddress", () => {
  it("ignores a header from a public or loopback peer", () => {
    expect(clientAddress("203.0.113.8", "198.51.100.9")).toBe("203.0.113.8");
    expect(clientAddress("127.0.0.1", "203.0.113.9")).toBe("127.0.0.1");
    expect(clientAddress("::ffff:127.0.0.1", "203.0.113.9")).toBe("127.0.0.1");
  });

  it("uses Railway X-Real-IP when the socket peer is a private proxy", () => {
    expect(clientAddress("10.1.2.3", "203.0.113.9")).toBe("203.0.113.9");
    expect(clientAddress("::ffff:10.1.2.3", "198.51.100.4")).toBe("198.51.100.4");
    expect(clientAddress("fd12::1", "203.0.113.4, 10.0.0.1")).toBe("203.0.113.4");
    expect(clientAddress("192.168.1.2", "not-an-ip")).toBe("192.168.1.2");
    expect(clientAddress("172.16.0.4", undefined)).toBe("172.16.0.4");
  });
});

it("replaces a caller-supplied X-Forwarded-For on a direct connection", async () => {
  installClientIp();
  const server = http.createServer((req, res) => {
    res.end(String(req.headers["x-forwarded-for"]));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const port = (server.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/`, {
      headers: { "x-forwarded-for": "203.0.113.9", "x-real-ip": "203.0.113.8" },
    });
    expect(await res.text()).toBe("127.0.0.1");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});
