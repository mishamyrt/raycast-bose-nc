import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export const EXEC_TIMEOUT = 10_000;
export const DEFAULT_MAX_LEVEL = 10;
export const NC_LEVEL_TRANSPARENCY = 0;

export type Capability = "nc_get" | "nc_set" | "nc_off";

const EXTENDED_PATH = `${process.env.HOME}/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/sbin:${process.env.PATH}`;

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;]*m/g;

interface ScanEntry {
  name: string;
  address: string;
  product: string;
  capabilities: Capability[];
  max_nc_level: number;
}

export interface Device {
  name: string;
  address: string;
  capabilities: Capability[];
  maxNcLevel: number;
}

export interface NcStatus {
  enabled: boolean;
  level: number;
  maxLevel: number;
}

const inflight = new Map<string, Promise<string>>();

export function boseNc(args: string[]): Promise<string> {
  const key = args.join("\0");
  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = execFileAsync("bose-nc", args, {
    timeout: EXEC_TIMEOUT,
    env: { ...process.env, PATH: EXTENDED_PATH, NO_COLOR: "1", TERM: "dumb" },
  })
    .then(({ stdout }) => stdout.replace(ANSI_RE, "").trim())
    .finally(() => inflight.delete(key));

  inflight.set(key, promise);
  return promise;
}

export function parseDevices(json: string): Device[] {
  const entries: ScanEntry[] = JSON.parse(json);
  return entries.map((e) => ({
    name: e.name,
    address: e.address,
    capabilities: e.capabilities,
    maxNcLevel: e.max_nc_level,
  }));
}

export function parseStatus(output: string): NcStatus {
  if (output.includes("OFF")) {
    return { enabled: false, level: 0, maxLevel: DEFAULT_MAX_LEVEL };
  }
  const match = output.match(/level (\d+)(?:\/(\d+))?/);
  return {
    enabled: true,
    level: match ? parseInt(match[1]) : 0,
    maxLevel: match?.[2] ? parseInt(match[2]) : DEFAULT_MAX_LEVEL,
  };
}
