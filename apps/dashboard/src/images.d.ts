declare module "*.webp" {
  const address: string;
  export default address;
}

declare namespace React {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
