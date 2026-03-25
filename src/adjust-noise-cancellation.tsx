import { List, ActionPanel, Action, showToast, Toast, useNavigation, Icon, Color } from "@raycast/api";
import { useState, useEffect, useCallback, useRef } from "react";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const EXEC_TIMEOUT = 10_000;

interface Device {
  name: string;
  address: string;
}

interface NcStatus {
  enabled: boolean;
  level: number;
  maxLevel: number;
}

async function boseNc(args: string[]): Promise<string> {
  const escaped = args.map((a) => `'${a.replace(/'/g, "'\\''")}'`);
  const cmd = ["bose-nc", ...escaped].join(" ");
  const { stdout } = await execAsync(cmd, {
    shell: "/bin/zsh",
    timeout: EXEC_TIMEOUT,
    env: {
      ...process.env,
      PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.HOME}/.local/bin:${process.env.PATH}`,
    },
  });
  return stdout.trim();
}

function parseDevices(output: string): Device[] {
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

function parseStatus(output: string): NcStatus {
  if (output.includes("OFF")) {
    return { enabled: false, level: 0, maxLevel: 10 };
  }
  const match = output.match(/level (\d+)(?:\/(\d+))?/);
  return {
    enabled: true,
    level: match ? parseInt(match[1]) : 0,
    maxLevel: match?.[2] ? parseInt(match[2]) : 10,
  };
}

export default function Command() {
  const { push } = useNavigation();
  const [devices, setDevices] = useState<Device[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const didScan = useRef(false);
  useEffect(() => {
    if (didScan.current) return;
    didScan.current = true;
    (async () => {
      try {
        const output = await boseNc(["scan"]);
        const found = parseDevices(output);
        if (found.length === 0) {
          await showToast({ style: Toast.Style.Failure, title: "No Bose devices found" });
          setIsLoading(false);
          return;
        }
        if (found.length === 1) {
          push(<DeviceView device={found[0]} />);
          return;
        }
        setDevices(found);
      } catch (error) {
        await showToast({
          style: Toast.Style.Failure,
          title: "Failed to scan for devices",
          message: error instanceof Error ? error.message : String(error),
        });
      }
      setIsLoading(false);
    })();
  }, []);

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Select a Bose device">
      {devices.map((device) => (
        <List.Item
          key={device.address}
          title={device.name}
          subtitle={device.address}
          icon={Icon.Headphones}
          actions={
            <ActionPanel>
              <Action
                title="Select Device"
                icon={Icon.ArrowRight}
                onAction={() => push(<DeviceView device={device} />)}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}

function DeviceView({ device }: { device: Device }) {
  const [status, setStatus] = useState<NcStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const didFetchStatus = useRef(false);
  useEffect(() => {
    if (didFetchStatus.current) return;
    didFetchStatus.current = true;
    (async () => {
      try {
        const output = await boseNc(["status", "-d", device.name]);
        setStatus(parseStatus(output));
      } catch (error) {
        await showToast({
          style: Toast.Style.Failure,
          title: "Failed to get status",
          message: error instanceof Error ? error.message : String(error),
        });
      }
      setIsLoading(false);
    })();
  }, [device.name]);

  const setLevel = useCallback(
    async (level: number, label: string) => {
      const prev = status;
      setStatus({ enabled: level > 0, level, maxLevel: prev?.maxLevel ?? 10 });
      try {
        await showToast({ style: Toast.Style.Animated, title: `Setting to ${label}…` });
        await boseNc(["set", String(level), "-d", device.name]);
        await showToast({ style: Toast.Style.Success, title: `Set to ${label}` });
      } catch (error) {
        setStatus(prev);
        await showToast({
          style: Toast.Style.Failure,
          title: "Failed to set level",
          message: error instanceof Error ? error.message : String(error),
        });
      }
    },
    [device.name, status],
  );

  const handleOff = useCallback(async () => {
    const prev = status;
    setStatus({ enabled: false, level: 0, maxLevel: prev?.maxLevel ?? 10 });
    try {
      await showToast({ style: Toast.Style.Animated, title: "Turning off…" });
      await boseNc(["off", "-d", device.name]);
      await showToast({ style: Toast.Style.Success, title: "Noise cancellation off" });
    } catch (error) {
      setStatus(prev);
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to turn off",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }, [device.name, status]);

  const statusText = status ? (status.enabled ? `ON — Level ${status.level}/${status.maxLevel}` : "OFF") : "…";

  const levelActions = (
    <ActionPanel.Section title="Set Custom Level">
      {Array.from({ length: 11 }, (_, i) => i).map((level) => (
        <Action key={level} title={`Level ${level}`} onAction={() => setLevel(level, `Level ${level}`)} />
      ))}
    </ActionPanel.Section>
  );

  return (
    <List isLoading={isLoading} navigationTitle={device.name} searchBarPlaceholder="Noise cancellation controls">
      <List.Section title={`Current: ${statusText}`}>
        <List.Item
          title="Noise Cancellation"
          subtitle="Maximum noise cancellation"
          icon={{ source: Icon.SpeakerOff, tintColor: Color.Blue }}
          accessories={status?.enabled && status.level === 10 ? [{ tag: { value: "Active", color: Color.Green } }] : []}
          actions={
            <ActionPanel>
              <Action
                title="Set Noise Cancellation"
                icon={Icon.SpeakerOff}
                onAction={() => setLevel(10, "Noise Cancellation")}
              />
              {levelActions}
            </ActionPanel>
          }
        />
        <List.Item
          title="Transparency"
          subtitle="Hear your surroundings"
          icon={{ source: Icon.SpeakerHigh, tintColor: Color.Orange }}
          accessories={status?.enabled && status.level === 0 ? [{ tag: { value: "Active", color: Color.Green } }] : []}
          actions={
            <ActionPanel>
              <Action title="Set Transparency" icon={Icon.SpeakerHigh} onAction={() => setLevel(0, "Transparency")} />
              {levelActions}
            </ActionPanel>
          }
        />
        <List.Item
          title="Off"
          subtitle="Disable noise cancellation"
          icon={{ source: Icon.XMarkCircle, tintColor: Color.Red }}
          accessories={status && !status.enabled ? [{ tag: { value: "Active", color: Color.Green } }] : []}
          actions={
            <ActionPanel>
              <Action title="Turn Off" icon={Icon.XMarkCircle} onAction={handleOff} />
              {levelActions}
            </ActionPanel>
          }
        />
      </List.Section>
    </List>
  );
}
