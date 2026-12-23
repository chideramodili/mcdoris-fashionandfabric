"use client";

import TokenAction from "../components/TokenAction";
import { unsubscribeEmails } from "../lib/auth";

export default function UnsubscribePage() {
  return <TokenAction title="Unsubscribe" run={(t) => unsubscribeEmails(t)} success="You will no longer get marketing emails from us." />;
}
