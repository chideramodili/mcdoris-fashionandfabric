"use client";

import TokenAction from "../../components/TokenAction";
import { confirmNewsletter } from "../../lib/auth";

export default function NewsletterConfirmPage() {
  return (
    <TokenAction
      title="Newsletter"
      run={async (t) => {
        const { welcomeCode } = await confirmNewsletter(t);
        return welcomeCode ? `Your welcome code is ${welcomeCode}.` : undefined;
      }}
      success="You are subscribed. Thank you!"
    />
  );
}
