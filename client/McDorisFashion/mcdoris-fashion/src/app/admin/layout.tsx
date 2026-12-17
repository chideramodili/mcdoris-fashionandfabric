import AdminShell from "./AdminShell";

export const metadata = {
  title: "McDoris Admin",
  robots: { index: false, follow: false }, // keep search engines out
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}