import { List, ActionPanel, Action, showToast, Toast, Icon, Color } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import {
  boseNc,
  parseStatus,
  DEFAULT_MAX_LEVEL,
  NC_LEVEL_MAX,
  NC_LEVEL_TRANSPARENCY,
  type Device,
} from "../lib/bose-nc";

export function DeviceView({ device }: { device: Device }) {
  const {
    isLoading,
    data: status,
    mutate,
  } = usePromise(
    async (name: string) => {
      const output = await boseNc(["status", "-d", name]);
      return parseStatus(output);
    },
    [device.name],
    {
      failureToastOptions: { title: "Failed to get status" },
    },
  );

  const setLevel = async (level: number, label: string) => {
    const toast = await showToast({ style: Toast.Style.Animated, title: `Setting to ${label}…` });
    try {
      await mutate(boseNc(["set", String(level), "-d", device.name]), {
        optimisticUpdate: () => ({
          enabled: true,
          level,
          maxLevel: status?.maxLevel ?? DEFAULT_MAX_LEVEL,
        }),
        shouldRevalidateAfter: false,
      });
      toast.style = Toast.Style.Success;
      toast.title = `Set to ${label}`;
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = "Failed to set level";
      toast.message = error instanceof Error ? error.message : String(error);
    }
  };

  const handleOff = async () => {
    const toast = await showToast({ style: Toast.Style.Animated, title: "Turning off…" });
    try {
      await mutate(boseNc(["off", "-d", device.name]), {
        optimisticUpdate: () => ({
          enabled: false,
          level: 0,
          maxLevel: status?.maxLevel ?? DEFAULT_MAX_LEVEL,
        }),
        shouldRevalidateAfter: false,
      });
      toast.style = Toast.Style.Success;
      toast.title = "Noise cancellation off";
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = "Failed to turn off";
      toast.message = error instanceof Error ? error.message : String(error);
    }
  };

  const statusText = status ? (status.enabled ? `ON — Level ${status.level}/${status.maxLevel}` : "OFF") : "…";

  const maxLevel = status?.maxLevel ?? DEFAULT_MAX_LEVEL;

  return (
    <List isLoading={isLoading} navigationTitle={device.name} searchBarPlaceholder="Noise cancellation controls">
      <List.Section title={`Current: ${statusText}`}>
        <List.Item
          title="Noise Cancellation"
          subtitle="Maximum noise cancellation"
          icon={{ source: Icon.SpeakerOff, tintColor: Color.Blue }}
          accessories={
            status?.enabled && status.level === NC_LEVEL_MAX ? [{ tag: { value: "Active", color: Color.Green } }] : []
          }
          actions={
            <ActionPanel>
              <Action
                title="Set Noise Cancellation"
                icon={Icon.SpeakerOff}
                onAction={() => setLevel(NC_LEVEL_MAX, "Noise Cancellation")}
              />
              <LevelActions maxLevel={maxLevel} onSetLevel={setLevel} />
            </ActionPanel>
          }
        />
        <List.Item
          title="Transparency"
          subtitle="Hear your surroundings"
          icon={{ source: Icon.SpeakerHigh, tintColor: Color.Orange }}
          accessories={
            status?.enabled && status.level === NC_LEVEL_TRANSPARENCY
              ? [{ tag: { value: "Active", color: Color.Green } }]
              : []
          }
          actions={
            <ActionPanel>
              <Action
                title="Set Transparency"
                icon={Icon.SpeakerHigh}
                onAction={() => setLevel(NC_LEVEL_TRANSPARENCY, "Transparency")}
              />
              <LevelActions maxLevel={maxLevel} onSetLevel={setLevel} />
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
              <LevelActions maxLevel={maxLevel} onSetLevel={setLevel} />
            </ActionPanel>
          }
        />
      </List.Section>
    </List>
  );
}

function LevelActions({
  maxLevel,
  onSetLevel,
}: {
  maxLevel: number;
  onSetLevel: (level: number, label: string) => void;
}) {
  return (
    <ActionPanel.Section title="Set Custom Level">
      {Array.from({ length: maxLevel + 1 }, (_, i) => (
        <Action key={i} title={`Level ${i}`} onAction={() => onSetLevel(i, `Level ${i}`)} />
      ))}
    </ActionPanel.Section>
  );
}
