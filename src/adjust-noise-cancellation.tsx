import { List, ActionPanel, Action, showToast, Toast, useNavigation, Icon } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { DeviceView } from "./components/DeviceView";
import { boseNc, parseDevices } from "./lib/bose-nc";

export default function Command() {
  const { push } = useNavigation();

  const { isLoading, data: devices = [] } = usePromise(
    async () => {
      const output = await boseNc(["scan", "--json"]);
      return parseDevices(output);
    },
    [],
    {
      onData(found) {
        if (found.length === 0) {
          showToast({ style: Toast.Style.Failure, title: "No Bose devices found" });
        }
      },
      failureToastOptions: { title: "Failed to scan for devices" },
    },
  );

  if (devices.length === 1) {
    return <DeviceView device={devices[0]} />;
  }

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
