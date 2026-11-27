import { esc, layout, ORANGE, type Lang, type Shop } from "./templates";

const T = {
  en: {
    verifySubject: "Confirm your email address",
    verifyTitle: "Welcome! Please confirm your email",
    verifyBody: (name: string) => `Hi ${name}, thanks for creating an account. Please confirm your email address to finish setting it up.`,
    verifyButton: "Confirm my email",
    verifyExpiry: "This link works for 24 hours.",
    resetSubject: "Reset your password",
    resetTitle: "Reset your password",
    resetBody: (name: string) => `Hi ${name}, we received a request to reset your password.`,
    resetButton: "Choose a new password",
    resetExpiry: "This link works for 1 hour and can be used once.",
    ignore: "If you did not ask for this, you can ignore this email. Nothing will change.",
  },
  es: {
    verifySubject: "Confirme su correo electrónico",
    verifyTitle: "¡Bienvenido! Confirme su correo",
    verifyBody: (name: string) => `Hola ${name}, gracias por crear una cuenta. Confirme su correo electrónico para terminar de configurarla.`,
    verifyButton: "Confirmar mi correo",
    verifyExpiry: "Este enlace funciona durante 24 horas.",
    resetSubject: "Restablezca su contraseña",
    resetTitle: "Restablezca su contraseña",
    resetBody: (name: string) => `Hola ${name}, recibimos una solicitud para restablecer su contraseña.`,
    resetButton: "Elegir una nueva contraseña",
    resetExpiry: "Este enlace funciona durante 1 hora y solo se puede usar una vez.",
    ignore: "Si usted no lo solicitó, puede ignorar este correo. No cambiará nada.",
  },
} as const;

type Out = { subject: string; html: string; text: string };

function build(shop: Shop, lang: Lang, kind: "verify" | "reset", name: string, link: string): Out {
  const t = T[lang];
  const title = kind === "verify" ? t.verifyTitle : t.resetTitle;
  const intro = kind === "verify" ? t.verifyBody(name) : t.resetBody(name);
  const button = kind === "verify" ? t.verifyButton : t.resetButton;
  const expiry = kind === "verify" ? t.verifyExpiry : t.resetExpiry;
  const body = `<p style="font-size:15px">${esc(intro)}</p><p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none">${esc(button)}</a></p><p style="font-size:13px;color:#555">${esc(expiry)}</p>`;
  return {
    subject: kind === "verify" ? t.verifySubject : t.resetSubject,
    html: layout(shop, title, body, esc(t.ignore)),
    text: `${intro}\n${link}\n${expiry}\n${t.ignore}`,
  };
}

export const verifyEmailMessage = (shop: Shop, lang: Lang, name: string, link: string): Out => build(shop, lang, "verify", name, link);
export const passwordResetMessage = (shop: Shop, lang: Lang, name: string, link: string): Out => build(shop, lang, "reset", name, link);
