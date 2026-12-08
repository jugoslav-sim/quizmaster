import crypto from "node:crypto";

interface ClaimedCredential {
  salt: string;
  hash: string;
}

declare global {
  var __quizmasterSigningSecret: string | undefined;
  var __quizmasterClaimedTeacher: ClaimedCredential | undefined;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getSigningSecret(): string {
  const envSecret = process.env.TEACHER_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis.__quizmasterSigningSecret) {
    globalThis.__quizmasterSigningSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__quizmasterSigningSecret;
}

export type TeacherAuthSource = "env" | "claimed" | "unset";

export function getTeacherAuthSource(): TeacherAuthSource {
  if (process.env.TEACHER_PASSCODE && process.env.TEACHER_PASSCODE.trim().length > 0) {
    return "env";
  }
  if (globalThis.__quizmasterClaimedTeacher) {
    return "claimed";
  }
  return "unset";
}

function hashPasscode(passcode: string, salt: string): Buffer {
  return crypto.scryptSync(passcode, salt, 64);
}

export function claimInitialTeacherPasscode(passcode: string): boolean {
  if (getTeacherAuthSource() !== "unset") {
    return false;
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPasscode(passcode, salt).toString("hex");
  globalThis.__quizmasterClaimedTeacher = { salt, hash };
  return true;
}

export function verifyTeacherPasscode(candidate: string): boolean {
  const envPasscode = process.env.TEACHER_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    const a = crypto.createHash("sha256").update(candidate).digest();
    const b = crypto.createHash("sha256").update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const claimed = globalThis.__quizmasterClaimedTeacher;
  if (!claimed) {
    return false;
  }

  const derived = hashPasscode(candidate, claimed.salt);
  const expected = Buffer.from(claimed.hash, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function issueTeacherToken(): string {
  const payload = {
    role: "teacher" as const,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifyTeacherToken(authHeader: string | null): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const token = authHeader.slice(7).trim();
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex === token.length - 1) {
    return false;
  }

  const encodedPayload = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === "teacher" && typeof decoded.exp === "number" && Date.now() < decoded.exp;
  } catch {
    return false;
  }
}
