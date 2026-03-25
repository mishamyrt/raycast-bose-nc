import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export const EXEC_TIMEOUT = 10_000;
export const DEFAULT_MAX_LEVEL = 10;
export const NC_LEVEL_MAX = 10;
export const NC_LEVEL_TRANSPARENCY = 0;

const EXTENDED_PATH = `/opt/homebrew/bin:/usr/local/bin:${process.env.HOME}/.local/bin:${process.env.PATH}`;

export interface Device {
  name: string;
  address: string;
}

export interface NcStatus {
  enabled: boolean;
  level: number;
  maxLevel: number;
}

export async function boseNc(args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("bose-nc", args, {
    timeout: EXEC_TIMEOUT,
    env: { ...process.env, PATH: EXTENDED_PATH },
  });
  return stdout.trim();
}

export function parseDevices(output: string): Device[] {
  if (output.includes("No connected Bose devices found")) {
    return [];
  }
  return output
    .split("\n")
    .map((line) => {
      const match = line.trim().match(/^(.+?)\s+\(([^)]+)\)$/);
      return match ? { name: match[1], address: match[2] } : null;
    })
    .filter((d): d is Device => d !== null);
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
