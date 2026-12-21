const openApiSpec = String.raw`openapi: 3.1.0
info:
  title: PostMax Developer API
  version: 1.0.0
  description: Free developer preview. MCP exposes workspace and media discovery tools. Media tools require media:read; workspace summary requires workspace:read.
servers:
  - url: https://uploadmax.vercel.app/api
components:
  securitySchemes:
    PostMaxBearer:
      type: http
      scheme: bearer
      bearerFormat: PostMax API key
security:
  - PostMaxBearer: []
paths:
  /oauth/token:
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
    get:
      summary: MCP server information
      responses:
        "200":
          description: MCP server metadata
    post:
      summary: MCP JSON-RPC endpoint
      description: "Supports initialize, ping, tools/list and tools/call. Tools: postmax_workspace_summary (workspace:read), postmax_list_media, postmax_search_media, postmax_get_media, postmax_list_media_groups (media:read). Results are restricted to the active workspace."
  /developer/v1/workspace:
    get:
      summary: Read active workspace summary
      description: Requires workspace:read. Returns the active workspace name and sampled media count.
      responses:
        "200":
          description: Workspace summary
        "401":
          description: Invalid or missing bearer token
        "403":
          description: Missing scope or workspace unavailable
  /developer/v1/media:
    get:
      summary: List, search or retrieve media
      description: Requires media:read. Results are restricted to the active workspace.
      parameters:
        - name: id
          in: query
          schema:
            type: string
        - name: q
          in: query
          schema:
            type: string
            maxLength: 100
        - name: type
          in: query
          schema:
            type: string
            enum: [image, video]
        - name: limit
          in: query
          schema:
            type: integer
            minimum: 1
            maximum: 50
            default: 20
      responses:
        "200":
          description: Media results
        "401":
          description: Invalid or missing bearer token
        "403":
          description: Missing media:read scope
      responses:
        "200":
          description: JSON-RPC response
`;

export async function GET() {
  return new Response(openApiSpec, {
    headers: {
      "Content-Type": "application/yaml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
