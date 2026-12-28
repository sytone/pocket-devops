export declare const root: string;

export interface PocketSettings {
  root: string;
  port: number;
  dataDir: string;
  organization?: string;
  project?: string;
}

export declare function loadSettings(env?: NodeJS.ProcessEnv): PocketSettings;
