import { NextResponse } from 'next/server';

// Chrome DevTools makes this request automatically
// Return empty object to suppress 404 errors in logs
export async function GET() {
  return NextResponse.json({}, { status: 200 });
}


