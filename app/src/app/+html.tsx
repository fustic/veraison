// The HTML shell of the web build. Only the web build uses it (native apps ignore it).
// Google Analytics (GA4) goes here so every page view on veraison.ivanovs.de is counted.
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const GA_ID = 'G-FWCJPF0DED';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#7A1F3D" />
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`,
          }}
        />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
