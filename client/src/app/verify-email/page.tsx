"use client";

import TokenAction from "../components/TokenAction";
import { verifyEmailToken } from "../lib/auth";

export default function VerifyEmailPage() {
  return <TokenAction title="Confirm Email" run={(t) => verifyEmailToken(t)} success="Thank you. Your email is confirmed." />;
}
