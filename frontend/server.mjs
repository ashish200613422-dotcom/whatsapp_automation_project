import http from "node:http";
import https from "node:https";
import next from "next";

const dev = process.argv.includes("--dev");
const hostname = process.env.HOSTNAME || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const backendUrl = new URL(process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:5000");
const hmrPath = /^\/_next\/hmr(?:\?|$)/;
const socketPath = /^\/socket\.io(?:\/|\?|$)/;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port");
}
if (backendUrl.protocol !== "http:" && backendUrl.protocol !== "https:") {
  throw new Error("BACKEND_INTERNAL_URL must use HTTP or HTTPS");
}

const app = next({ dev, hostname, port });
await app.prepare();

const handleRequest = app.getRequestHandler();
const handleNextUpgrade = app.getUpgradeHandler();
const server = http.createServer((request, response) => handleRequest(request, response));

server.on("upgrade", (request, clientSocket, clientHead) => {
  // HMR belongs to Next's dev server. Keep it ahead of the backend socket proxy.
  if (hmrPath.test(request.url || "")) {
    void handleNextUpgrade(request, clientSocket, clientHead);
    return;
  }

  if (!socketPath.test(request.url || "")) {
    void handleNextUpgrade(request, clientSocket, clientHead);
    return;
  }

  const upstreamTransport = backendUrl.protocol === "https:" ? https : http;
  const upstreamRequest = upstreamTransport.request({
    protocol: backendUrl.protocol,
    hostname: backendUrl.hostname,
    port: backendUrl.port || (backendUrl.protocol === "https:" ? 443 : 80),
    method: request.method,
    path: request.url,
    headers: request.headers,
  });

  upstreamRequest.on("upgrade", (upstreamResponse, upstreamSocket, upstreamHead) => {
    const statusLine = `HTTP/1.1 ${upstreamResponse.statusCode || 101} ${upstreamResponse.statusMessage || "Switching Protocols"}`;
    const responseHeaders = [];
    for (let index = 0; index < upstreamResponse.rawHeaders.length; index += 2) {
      responseHeaders.push(`${upstreamResponse.rawHeaders[index]}: ${upstreamResponse.rawHeaders[index + 1]}`);
    }

    clientSocket.write(`${[statusLine, ...responseHeaders, "", ""].join("\r\n")}`);
    if (clientHead.length) upstreamSocket.write(clientHead);
    if (upstreamHead.length) clientSocket.write(upstreamHead);
    upstreamSocket.pipe(clientSocket).pipe(upstreamSocket);
  });

  upstreamRequest.on("response", (upstreamResponse) => {
    const statusLine = `HTTP/1.1 ${upstreamResponse.statusCode || 502} ${upstreamResponse.statusMessage || "Bad Gateway"}`;
    const responseHeaders = [];
    for (let index = 0; index < upstreamResponse.rawHeaders.length; index += 2) {
      responseHeaders.push(`${upstreamResponse.rawHeaders[index]}: ${upstreamResponse.rawHeaders[index + 1]}`);
    }
    clientSocket.write(`${[statusLine, ...responseHeaders, "Connection: close", "", ""].join("\r\n")}`);
    upstreamResponse.pipe(clientSocket);
  });

  upstreamRequest.on("error", () => {
    if (clientSocket.destroyed) return;
    clientSocket.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
  });

  clientSocket.on("error", () => upstreamRequest.destroy());
  clientSocket.on("close", () => upstreamRequest.destroy());
  upstreamRequest.end();
});

server.listen(port, hostname, () => {
  console.log(`Loopline frontend listening on http://${hostname}:${port}`);
});
