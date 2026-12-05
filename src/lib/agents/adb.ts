import { create } from "zustand";

/**
 * Android over WebUSB (Chrome / Edge). The ADB stack (ya-webadb) is loaded
 * on demand so it costs nothing until someone plugs a phone in.
 * The RSA key lives in this browser's IndexedDB; the phone asks once to trust it.
 */

export const ANTIGEM_PKG = "ai.antigem";
export const ANTIGEM_RELEASES = "https://github.com/antigem/antigem/releases/latest";

export type AdbPhase = "idle" | "picking" | "authorizing" | "connected" | "error";

export interface AdbDeviceInfo {
  serial: string;
  manufacturer: string;
  model: string;
  android: string;
  sdk: string;
  abi: string;
  battery?: number;
  antigem: boolean;
}

interface AdbState {
  phase: AdbPhase;
  info?: AdbDeviceInfo;
  error?: string;
  log: { cmd: string; out: string; at: number }[];
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  run: (cmd: string) => Promise<string>;
  refresh: () => Promise<void>;
  openAntigem: () => Promise<void>;
}

type AdbLike = {
  getProp: (k: string) => Promise<string>;
  subprocess: { noneProtocol: { spawnWaitText: (c: string | readonly string[]) => Promise<string> } };
  close: () => Promise<void>;
  disconnected: Promise<void>;
};

let adb: AdbLike | null = null;

export function webUsbSupported() {
  return typeof navigator !== "undefined" && "usb" in navigator;
}

async function readInfo(a: AdbLike, serial: string): Promise<AdbDeviceInfo> {
  const [manufacturer, model, android, sdk, abi] = await Promise.all(
    ["ro.product.manufacturer", "ro.product.model", "ro.build.version.release", "ro.build.version.sdk", "ro.product.cpu.abi"].map((k) => a.getProp(k).catch(() => "")),
  );
  const sh = a.subprocess.noneProtocol;
  const pkgs = await sh.spawnWaitText(["pm", "list", "packages", ANTIGEM_PKG]).catch(() => "");
  const bat = await sh.spawnWaitText(["dumpsys", "battery"]).catch(() => "");
  const lvl = /level:\s*(\d+)/.exec(bat)?.[1];
  return {
    serial,
    manufacturer: cap(manufacturer.trim()),
    model: model.trim() || "Android device",
    android: android.trim(),
    sdk: sdk.trim(),
    abi: abi.trim(),
    battery: lvl ? Number(lvl) : undefined,
    antigem: pkgs.split("\n").some((l) => l.trim() === `package:${ANTIGEM_PKG}`),
  };
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function friendly(e: unknown): string {
  const err = e as Error & { name?: string };
  const n = err?.constructor?.name ?? err?.name ?? "";
  const m = err?.message ?? String(e);
  if (/Busy/i.test(n) || /busy|claimInterface|Unable to claim/i.test(m))
    return "Another program is holding the phone. Run “adb kill-server” on this computer, close Android Studio, then try again.";
  if (/NotFound|No device selected/i.test(n + m)) return "No phone was picked. Try again whenever it’s plugged in.";
  if (/SecurityError|denied/i.test(n + m)) return "The browser blocked USB access. Allow it for this site and try again.";
  return m || "Couldn’t talk to the phone.";
}

export const useAdb = create<AdbState>()((set, get) => ({
  phase: "idle",
  log: [],
  connect: async () => {
    if (!webUsbSupported()) {
      set({ phase: "error", error: "This browser can’t reach USB devices. Open Mercury in Chrome or Edge on a computer." });
      return;
    }
    set({ phase: "picking", error: undefined });
    try {
      const [{ Adb, AdbDaemonTransport }, { AdbDaemonWebUsbDeviceManager }, Cred] = await Promise.all([
        import("@yume-chan/adb"),
        import("@yume-chan/adb-daemon-webusb"),
        import("@yume-chan/adb-credential-web"),
      ]);
      const mgr = AdbDaemonWebUsbDeviceManager.BROWSER;
      if (!mgr) throw new Error("This browser can’t reach USB devices.");
      const device = await mgr.requestDevice();
      if (!device) {
        set({ phase: "idle" });
        return;
      }
      const connection = await device.connect();
      set({ phase: "authorizing" });
      const transport = await AdbDaemonTransport.authenticate({
        serial: device.serial,
        connection,
        credentialStore: new Cred.default("Mercury"),
      });
      const a = new Adb(transport) as unknown as AdbLike;
      adb = a;
      void a.disconnected.then(() => {
        if (adb === a) {
          adb = null;
          set({ phase: "idle", info: undefined });
        }
      });
      set({ phase: "connected", info: await readInfo(a, device.serial) });
    } catch (e) {
      set({ phase: "error", error: friendly(e) });
    }
  },
  disconnect: async () => {
    const a = adb;
    adb = null;
    set({ phase: "idle", info: undefined, log: [] });
    await a?.close().catch(() => undefined);
  },
  refresh: async () => {
    if (!adb || !get().info) return;
    set({ info: await readInfo(adb, get().info!.serial) });
  },
  run: async (cmd) => {
    if (!adb) throw new Error("No phone connected.");
    const out = await adb.subprocess.noneProtocol.spawnWaitText(cmd);
    set({ log: [...get().log.slice(-19), { cmd, out: out.trimEnd(), at: Date.now() }] });
    return out;
  },
  openAntigem: async () => {
    if (!adb) return;
    await adb.subprocess.noneProtocol.spawnWaitText(["monkey", "-p", ANTIGEM_PKG, "-c", "android.intent.category.LAUNCHER", "1"]);
  },
}));
