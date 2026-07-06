/**
 * Catch-all API Proxy Route
 * ═════════════════════════
 * Forwards all /api/* requests from the Next.js frontend to the FastAPI backend.
 *
 * Benefits:
 *  - Eliminates CORS — all requests are same-origin from the browser's perspective
 *  - Backend URL is never exposed to the client
 *  - Works identically in dev (localhost) and production (Vercel/Render)
 */

import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL =
  process.env.BACKEND_URL || "http://localhost:8000";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, await params);
}

async function proxyRequest(
  request: NextRequest,
  params: { path: string[] }
) {
  const path = params.path.join("/");
  const targetUrl = `${BACKEND_URL}/api/${path}`;

  // Forward query string
  const { searchParams } = request.nextUrl;
  const queryString = searchParams.toString();
  const fullUrl = queryString ? `${targetUrl}?${queryString}` : targetUrl;

  // Build headers — forward relevant ones, skip hop-by-hop headers
  const headers = new Headers();
  const skipHeaders = new Set([
    "host",
    "connection",
    "keep-alive",
    "transfer-encoding",
    "te",
    "trailer",
    "upgrade",
  ]);

  request.headers.forEach((value, key) => {
    if (!skipHeaders.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  // Build the fetch options
  const fetchOptions: RequestInit = {
    method: request.method,
    headers,
  };

  // Forward body for non-GET/HEAD requests
  if (request.method !== "GET" && request.method !== "HEAD") {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      // Stream form data as-is for file uploads
      fetchOptions.body = await request.arrayBuffer();
      // Let content-type pass through with boundary
    } else {
      try {
        fetchOptions.body = await request.arrayBuffer();
      } catch {
        // No body — that's fine for some requests
      }
    }
  }

  try {
    const response = await fetch(fullUrl, fetchOptions);

    // Build response headers
    const responseHeaders = new Headers();
    response.headers.forEach((value, key) => {
      if (!skipHeaders.has(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    });

    const body = await response.arrayBuffer();

    return new NextResponse(body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error(`[API Proxy] Failed to reach backend at ${fullUrl}:`, error);

    return NextResponse.json(
      {
        detail: "Backend server is not reachable. Please ensure it is running.",
      },
      { status: 502 }
    );
  }
}
