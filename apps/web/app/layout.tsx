import "uikit/dist/css/uikit.min.css";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata = {
  title: "EYOCODE — Link studio",
  description:
    "Turn a URL into a geometric black-and-white code. Choose a style and export scalable artwork.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
