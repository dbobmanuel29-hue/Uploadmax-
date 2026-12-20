import { NextResponse } from "next/server";
const spec = {
  "openapi": "3.1.0",
  "info": {
    "title": "PostMax Developer API",
    "version": "1.0.0",
    "description": "Free developer preview. Authenticate with a PostMax API key using the Bearer scheme. Current public API tools are read-only."
  },
  "servers": [{ "url": "https://uploadmax.vercel.app/api" }],
  "components": {
    "securitySchemes": { "PostMaxBearer": { "type": "http", "scheme": "bearer", "bearerFormat": "PostMax API key" } }
  },
  "security": [{ "PostMaxBearer": [] }],
  "paths": {
    "/mcp": {
      "get": { "summary": "MCP server information", "responses": { "200": { "description": "MCP server metadata" } } },
      "post": { "summary": "MCP JSON-RPC endpoint", "description": "Supports initialize, ping, tools/list, and tools/call over JSON-RPC 2.0.", "responses": { "200": { "description": "JSON-RPC response" } } }
    }
  }
};
export async function GET() { return NextResponse.json(spec); }
