import { NextResponse } from "next/server";

const ASSET_LINKS = [
  {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "com.keepsloading.ipod.twa",
      sha256_cert_fingerprints: [
        "F2:E4:68:F6:AF:F1:D5:B8:39:D3:58:C0:E4:DF:42:30:B1:C1:30:85:A1:0A:7A:99:E8:4F:14:B3:06:C9:2E:6A",
      ],
    },
  },
];

export async function GET() {
  return NextResponse.json(ASSET_LINKS, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
