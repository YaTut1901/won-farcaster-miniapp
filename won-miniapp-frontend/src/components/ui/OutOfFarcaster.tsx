"use client";

export function OutOfFarcaster() {
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center space-y-3 px-6">
        <p className="text-lg font-semibold">Open this miniapp in Farcaster</p>
        <p className="text-sm text-gray-500">
          This experience is only available inside the Farcaster miniapp environment.
        </p>
      </div>
    </div>
  );
}
