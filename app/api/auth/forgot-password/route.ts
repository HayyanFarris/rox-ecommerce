import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  consumeResetRateLimit,
  createRateLimitKey,
  getClientIp,
  hashResetToken,
  removeExpiredResetRateLimits,
} from "@/lib/password-reset";
import { forgotPasswordSchema } from "@/lib/validations/password-reset";

const genericMessage =
  "Jika email terdaftar, instruksi untuk mengatur ulang sandi akan dikirim.";

function getApplicationUrl() {
  const appUrl = process.env.NEXTAUTH_URL;
  if (!appUrl) throw new Error("NEXTAUTH_URL is required for password reset links");

  const url = new URL(appUrl);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("Password reset links must use HTTPS in production");
  }
  return url;
}

function getPasswordResetUrl(token: string) {
  const url = new URL("/reset-password", getApplicationUrl());
  url.searchParams.set("token", token);
  return url.toString();
}

function validatePasswordResetConfiguration() {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new Error("RESEND_API_KEY and EMAIL_FROM are required for password reset emails");
  }
  getApplicationUrl();
}

async function sendResetEmail(email: string, resetUrl: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY and EMAIL_FROM are required for password reset emails");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Atur ulang sandi akun R.O.X.",
      text: `Gunakan tautan berikut untuk mengatur ulang sandi akun R.O.X. Tautan berlaku selama 1 jam dan hanya dapat digunakan sekali:\n\n${resetUrl}\n\nJika kamu tidak meminta pengaturan ulang sandi, abaikan email ini.`,
      html: `<p>Gunakan tautan berikut untuk mengatur ulang sandi akun R.O.X. Tautan berlaku selama 1 jam dan hanya dapat digunakan sekali.</p><p><a href="${resetUrl}">Atur ulang sandi</a></p><p>Jika kamu tidak meminta pengaturan ulang sandi, abaikan email ini.</p>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    let providerMessage = "Provider returned no error message.";
    try {
      const body: unknown = JSON.parse(await response.text());
      if (
        typeof body === "object" &&
        body !== null &&
        "message" in body &&
        typeof body.message === "string"
      ) {
        providerMessage = body.message.slice(0, 300);
      }
    } catch {
      providerMessage = "Could not parse the provider error response.";
    }

    console.error("Password reset email delivery failed:", {
      status: response.status,
      message: providerMessage,
    });
    throw new Error("Password reset email delivery failed");
  }
}

export async function POST(request: Request) {
  if (process.env.PASSWORD_RESET_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Fitur lupa sandi masih dalam tahap pengembangan." },
      { status: 503 }
    );
  }

  try {
    validatePasswordResetConfiguration();
  } catch (error) {
    console.error("Password reset email service is not configured:", error);
    return NextResponse.json(
      { error: "Layanan reset sandi belum dikonfigurasi. Hubungi administrator." },
      { status: 503 }
    );
  }

  let userIdentified = false;
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Masukkan alamat email yang valid." }, { status: 400 });
    }

    await removeExpiredResetRateLimits();

    const clientIp = getClientIp(request.headers);
    if (
      clientIp &&
      !(await consumeResetRateLimit(createRateLimitKey("ip", clientIp), 20))
    ) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba lagi dalam 15 menit." },
        { status: 429 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    if (!(await consumeResetRateLimit(createRateLimitKey("email", email), 3))) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba lagi dalam 15 menit." },
        { status: 429 }
      );
    }

    const users = await prisma.user.findMany({
      where: { email },
      select: { id: true, email: true },
      take: 2,
    });

    if (users.length !== 1) {
      return NextResponse.json({ message: genericMessage });
    }

    const user = users[0];
    userIdentified = true;
    const token = randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordResetToken.upsert({
      where: { userId: user.id },
      create: { userId: user.id, tokenHash, expiresAt },
      update: { tokenHash, expiresAt, createdAt: new Date() },
    });

    try {
      await sendResetEmail(user.email, getPasswordResetUrl(token));
    } catch (error) {
      console.error("Password reset email could not be delivered:", error);
    }

    return NextResponse.json({ message: genericMessage });
  } catch (error) {
    console.error("Forgot password request failed:", error);
    if (userIdentified) return NextResponse.json({ message: genericMessage });

    return NextResponse.json(
      { error: "Permintaan reset sandi gagal diproses. Coba lagi nanti." },
      { status: 500 }
    );
  }
}
