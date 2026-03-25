# Bose Noise Cancellation

A [Raycast](https://raycast.com) extension to control noise cancellation on connected Bose headphones.

## Features

- Scan for connected Bose devices via Bluetooth
- Switch between Noise Cancellation, Transparency, and Off modes
- Set a custom noise cancellation level (0–10)

## Prerequisites

This extension requires the [`bose-nc`](https://github.com/mishamyrt/bose-nc) CLI to be installed on your system.

```sh
brew install mishamyrt/tap/bose-nc
```

Make sure the binary is accessible from one of the standard paths: `/opt/homebrew/bin`, `/usr/local/bin`, or `~/.local/bin`.

## Installation

1. Clone this repository
2. Install dependencies and build the extension:

```sh
npm install && npm run build
```

3. Open Raycast and run the **Import Extension** command, then select the project directory.

## Usage

Run the **Adjust Bose Noise Cancellation** command in Raycast. If a single Bose device is connected, its control panel opens immediately. If multiple devices are found, you will be prompted to select one.

## License

[MIT](LICENSE) © Mikhael Khrustik
