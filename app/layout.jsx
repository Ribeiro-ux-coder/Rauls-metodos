import "./globals.css";

export const metadata = {
  title: "Rauls Métodos | Conhecimento, estratégia e resultado",
  description: "Conteúdos digitais sobre segurança financeira, prevenção a fraudes e negócios digitais.",
  applicationName: "Rauls Métodos",
  openGraph: {
    title: "Rauls Métodos | Conhecimento, estratégia e resultado",
    description: "Conteúdos digitais sobre segurança financeira, prevenção a fraudes e negócios digitais.",
    type: "website",
    locale: "pt_BR",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090b",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
