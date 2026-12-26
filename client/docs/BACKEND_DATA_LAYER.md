# Data-layer notes for the admin pages

Everything below lives in `src/app/lib/`. Please don't edit these files; if you need a change, tell the backend dev.
Each function works in preview mode (no backend) and returns sample or empty data there.

## Page text (About, FAQ, Returns)

Already connected. `pageContent.ts` keeps the same exports as before (`getPageContent`, `savePageContent`, `DEFAULT_CONTENT`, ...),
so the Page text admin screen and the public About, FAQ and Returns pages work unchanged.
Until something is saved, the sample text is shown. Changes appear on the public pages within about 10 seconds.
Raw HTML in the text is refused with a readable message. Keep paragraphs separated by a blank line.

## Customer messages (Contact form inbox) - screen still to build

```ts
import { adminGetMessages, adminSetMessageDone } from "../../lib/adminMessages";
const { messages, open } = await adminGetMessages();        // newest first; open = how many are not done
const onlyOpen = await adminGetMessages("open");
await adminSetMessageDone(id, true);                         // false to reopen
```

Each message: `{ id, name, email, phone, subject, message, handled, createdAt }`.
Suggest showing the number of open messages on the admin home card. Without this page nobody can read what customers send.

## Shop contact details and alert email - screen still to build

```ts
import { adminGetStoreContact, adminSaveStoreContact } from "../../lib/adminStore";
const c = await adminGetStoreContact();   // { email, phones[], whatsapp, notificationEmail, alertEmails[] }
await adminSaveStoreContact({ ...c, notificationEmail: "..." });
```

- `notificationEmail` is where customer messages are emailed. If it stays empty, no email is sent.
- Phones and WhatsApp use the international format, for example `+12409409615`.
- Nothing else in the store settings is changed by this call.
