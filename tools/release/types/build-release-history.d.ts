interface ReleaseHistoryTranslation {
  fa: string;
  en: string;
  ar?: string;
}

type ReleaseHistoryChange =
  | ReleaseHistoryTranslation
  | { title: ReleaseHistoryTranslation; items: ReleaseHistoryTranslation[] };

interface ReleaseHistoryEntry {
  version: string;
  candidateVersion?: string;
  title: ReleaseHistoryTranslation;
  date: string | null;
  status: 'development' | 'prepared' | 'published';
  summary: ReleaseHistoryTranslation;
  features: ReleaseHistoryChange[];
  fixes: ReleaseHistoryChange[];
  planned: ReleaseHistoryTranslation[];
  downloadBaseUrl: string | null;
}

interface ReleaseHistory {
  product: string;
  releases: ReleaseHistoryEntry[];
  languages?: readonly ('fa' | 'en' | 'ar')[];
}

declare module '*build-release-history.mjs' {
  export function releaseAssetNames(version: string): {
    guide: string;
    bridge: string;
    control: string;
    designer: string;
    sums: string;
  };
  export function parseReleaseHistory(source: string): ReleaseHistory;
  export function appReleaseHistoryHtml(data: ReleaseHistory, version: string): string;
  export function releaseHistoryHtml(
    data: ReleaseHistory,
    options?: { currentVersion?: string },
  ): string;
  export function buildReleaseHistory(options: {
    sourceFile: string;
    outFile: string;
    currentVersion?: string;
  }): string;
}
