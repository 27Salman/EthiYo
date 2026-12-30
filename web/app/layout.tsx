import "@fontsource-variable/manrope";
import "leaflet/dist/leaflet.css";
import "./style.css";
export const metadata = {
  title: "EthiYo • Group rides",
  description: "A shared checkpoint for your next ride.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
