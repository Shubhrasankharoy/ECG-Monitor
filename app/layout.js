import "./globals.css";

export const metadata = {
  title: "ECG Monitor",
  description: "Real-time ECG monitoring and analysis dashboard",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-dark-bg text-text-primary font-sans min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}