import { NextResponse } from "next/server";

export const GET = () =>
  NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "Coaching API",
      version: "1.0.0",
      description:
        "Lecture des cohortes, participants et candidatures de l'instance. Les clés API sont créées par un administrateur.",
    },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer" },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      "/cohorts": {
        get: {
          summary: "Lister les cohortes visibles",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", maximum: 500 } },
            { name: "offset", in: "query", schema: { type: "integer" } },
          ],
        },
      },
      "/participants": {
        get: {
          summary: "Lister les participants visibles",
          parameters: [
            { name: "cohortId", in: "query", schema: { type: "integer" } },
            { name: "search", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", maximum: 500 } },
            { name: "offset", in: "query", schema: { type: "integer" } },
          ],
        },
      },
    },
  });
