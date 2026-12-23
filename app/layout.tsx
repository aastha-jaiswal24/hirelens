import "./globals.css";

export const metadata = { title: "HireLens", description: "Match your resume to a job" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
