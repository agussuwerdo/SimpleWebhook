import { Html, Head, Main, NextScript } from 'next/document';

// Applies the saved (or system) theme before first paint to avoid a flash.
const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function Document() {
  return (
    <Html lang="en">
      <Head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
