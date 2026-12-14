export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { installClientIp } = await import("./server/clientIp");
    installClientIp();
  }
}
