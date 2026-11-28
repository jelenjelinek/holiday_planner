// Files imported as text with Vite's `?raw` suffix (test/config.test.ts reads wrangler.jsonc this way).
declare module '*?raw' {
  const text: string;
  export default text;
}
