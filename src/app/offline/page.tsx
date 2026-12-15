import { LogoMark } from "@/components/Icon";
import { RetryButton } from "./RetryButton";

export const metadata = { title: "Offline · STS ZED Assistance" };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm space-y-4">
        <LogoMark className="mx-auto h-12 w-12" />
        <h1 className="text-2xl font-bold">You are offline</h1>
        <p className="text-slate-500">
          This page has not been opened on this device before, so there is no saved copy. Pages you opened earlier still work, and anything you type is saved on the device and sent when the internet is back.
        </p>
        <RetryButton />
      </div>
    </main>
  );
}
