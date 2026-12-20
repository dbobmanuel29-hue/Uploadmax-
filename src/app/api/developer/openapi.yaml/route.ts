export async function GET() { return new Response("openapi: 3.1.0\ninfo:\n  title: PostMax Developer API\n  version: 1.0.0\n  description: Free developer preview. Current public tools are read-only.\nservers:\n  - url: https://uploadmax.vercel.app/api\ncomponents:\n  securitySchemes:\n    PostMaxBearer:\n      type: http\n      scheme: bearer\n      bearerFormat: PostMax API key\nsecurity:\n  - PostMaxBearer: []\npaths:\n  /oauth/token:
    post:
      summary: Exchange an authorization code or refresh token
      security: []
      requestBody:
        required: true
        content:
          application/x-www-form-urlencoded:
            schema:
              type: object
              properties:
                grant_type:
                  type: string
                  enum: [authorization_code, refresh_token]
                client_id:
                  type: string
                code:
                  type: string
                redirect_uri:
                  type: string
                code_verifier:
                  type: string
                refresh_token:
                  type: string
              required: [grant_type, client_id]
      responses:
        "200":
          description: Access and refresh tokens
  /oauth/revoke:
    post:
      summary: Revoke an access or refresh token
      security: []
      responses:
        "200":
          description: Token revoked or already invalid
  /mcp:
    get:\n      summary: MCP server information\n      responses:\n        \"200\":\n          description: MCP server metadata\n    post:\n      summary: MCP JSON-RPC endpoint\n      description: Supports initialize, ping, tools/list, and tools/call over JSON-RPC 2.0.\n      responses:\n        \"200\":\n          description: JSON-RPC response\n", { headers: { "Content-Type": "application/yaml; charset=utf-8", "Cache-Control": "public, max-age=3600" } }); }
