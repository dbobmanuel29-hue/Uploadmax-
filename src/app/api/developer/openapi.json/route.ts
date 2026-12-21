import { NextResponse } from "next/server";
const spec = {
  "openapi": "3.1.0",
  "info": {
    "title": "PostMax Developer API",
    "version": "1.0.0",
    "description": "Free developer preview. Authenticate with a PostMax API key or OAuth 2.1 bearer token. MCP exposes workspace and media discovery tools; all media tools require media:read and workspace summary requires workspace:read."
  },
  "servers": [{ "url": "https://uploadmax.vercel.app/api" }],
  "components": {
    "securitySchemes": { "PostMaxBearer": { "type": "http", "scheme": "bearer", "bearerFormat": "PostMax API key" } }
  },
  "security": [{ "PostMaxBearer": [] }],
  "paths": {
    "/oauth/token": { "post": { "summary": "Exchange an authorization code or refresh token", "security": [], "requestBody": { "required": true, "content": { "application/x-www-form-urlencoded": { "schema": { "type": "object", "properties": { "grant_type": { "type": "string", "enum": ["authorization_code", "refresh_token"] }, "client_id": { "type": "string" }, "code": { "type": "string" }, "redirect_uri": { "type": "string" }, "code_verifier": { "type": "string" }, "refresh_token": { "type": "string" } }, "required": ["grant_type", "client_id"] } } } }, "responses": { "200": { "description": "Access and refresh tokens" } } } },
    "/oauth/revoke": { "post": { "summary": "Revoke an access or refresh token", "security": [], "responses": { "200": { "description": "Token revoked or already invalid" } } } },
    "/mcp": {
      "get": { "summary": "MCP server information", "responses": { "200": { "description": "MCP server metadata" } } },
      "post": { "summary": "MCP JSON-RPC endpoint", "description": "Supports initialize, ping, tools/list, and tools/call over JSON-RPC 2.0. Tools: postmax_workspace_summary (workspace:read), postmax_list_media, postmax_search_media, postmax_get_media, and postmax_list_media_groups (media:read). All media results are restricted to the authenticated user's active workspace.", "responses": { "200": { "description": "JSON-RPC response" } } }
    }
  }
};
export async function GET() { return NextResponse.json(spec); }
