import "./globals.css";
export const metadata = { title: "A Company's Story | Tarangini Packaging", description: "A fictional company's filing history, explained." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="antialiased">{children}</body></html>;
}
