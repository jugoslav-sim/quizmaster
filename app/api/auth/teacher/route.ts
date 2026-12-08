import { NextRequest, NextResponse } from "next/server";
import {
  claimInitialTeacherPasscode,
  getTeacherAuthSource,
  issueTeacherToken,
  verifyTeacherPasscode,
} from "@/lib/teacherAuth";

export async function GET() {
  const source = getTeacherAuthSource();
  return NextResponse.json({
    requiresSetup: source === "unset",
    source,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      passcode?: unknown;
      action?: unknown;
    };

    const passcode = typeof body.passcode === "string" ? body.passcode.trim() : "";
    const action = body.action === "setup" ? "setup" : "login";
    const source = getTeacherAuthSource();

    if (action === "setup") {
      if (source !== "unset") {
        return NextResponse.json(
          { error: "Teacher passcode is already configured. Please sign in instead." },
          { status: 409 }
        );
      }

      if (passcode.length < 6 || passcode.length > 128) {
        return NextResponse.json(
          { error: "Passcode must be between 6 and 128 characters." },
          { status: 400 }
        );
      }

      const claimed = claimInitialTeacherPasscode(passcode);
      if (!claimed) {
        return NextResponse.json(
          { error: "Teacher passcode was already configured." },
          { status: 409 }
        );
      }

      return NextResponse.json({
        token: issueTeacherToken(),
        source: "claimed",
      });
    }

    if (source === "unset") {
      return NextResponse.json(
        {
          error: "No teacher passcode is set yet. Create one to claim Teacher Studio access.",
          requiresSetup: true,
        },
        { status: 409 }
      );
    }

    if (!passcode || !verifyTeacherPasscode(passcode)) {
      return NextResponse.json(
        { error: "Incorrect teacher passcode." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      token: issueTeacherToken(),
      source,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid authentication request." },
      { status: 400 }
    );
  }
}
