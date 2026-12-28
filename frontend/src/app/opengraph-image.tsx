import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Fair Squares demo: step inside a housing fund owned by its members. No real money.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const dataUrl = async (path: string) =>
  `data:image/png;base64,${(await readFile(join(process.cwd(), "public/brand", path))).toString("base64")}`;

export default async function Image() {
  const [nexa, logo, drawing] = await Promise.all([
    readFile(join(process.cwd(), "src/fonts/NexaBlack.otf")),
    dataUrl("logo-charcoal.png"),
    dataUrl("illustrations/propose-housing.png"),
  ]);
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#F7F9F8", color: "#231E23", fontFamily: "Nexa" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640, padding: "64px 24px 64px 64px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="" width={276} height={72} />
          <div style={{ display: "flex", fontSize: 72, lineHeight: 1.02, letterSpacing: "-0.02em" }}>
            Step inside the housing fund
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#266F6D" }}>A demo with made-up money</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 560, background: "#DEEEEA" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={drawing} alt="" width={500} height={368} />
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Nexa", data: nexa, weight: 900, style: "normal" }] }
  );
}
