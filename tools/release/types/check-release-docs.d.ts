declare module '*check-release-docs.mjs' {
  export function checkReleaseDocs(
    root?: string,
    options?: { recordReview?: boolean },
  ): { version: string; areas: Record<string, string> };
}
