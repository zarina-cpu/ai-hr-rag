import { Literata, Onest } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const onest = Onest({
  subsets: ["latin", "cyrillic"],
  variable: "--font-ui",
  display: "swap",
});

const literata = Literata({
  subsets: ["latin", "cyrillic"],
  variable: "--font-text",
  display: "swap",
});

export const metadata = {
  title: "Сафлор — кадровый справочник",
  description: "HR-консультант отвечает только по загруженной базе компании Сафлор.",
};

const themeBoot = `(function(){try{var t=localStorage.getItem('saflor-theme');var l=localStorage.getItem('saflor-locale');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.dataset.theme='dark';}else{document.documentElement.dataset.theme='light';}if(l==='uz'||l==='en'||l==='ru'){document.documentElement.lang=l;}}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="ru" className={`${onest.variable} ${literata.variable}`} suppressHydrationWarning>
      <body>
        <Script id="theme-boot" strategy="beforeInteractive">
          {themeBoot}
        </Script>
        {children}
      </body>
    </html>
  );
}
