import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PscmPurchasePhoto } from "../../client/src/components/purchase/PscmPurchasePhoto";

const image = "/api/media?key=cmms%2Fuploads%2Fitem.png";
const render = (photoUrl: string | null, sourceSystem = "PSCM") =>
  renderToStaticMarkup(<PscmPurchasePhoto item={{ sourceSystem, photoUrl }} name="قفازات" />);

describe("PSCM delegate item thumbnail", () => {
  it("provides the original CMMS image link and accessible item name", () => {
    const html = render(image);
    expect(html).toContain(`href="${image}"`);
    expect(html).toContain(`src="${image}"`);
    expect(html).toContain('alt="قفازات"');
  });
  it("leaves other sources, missing photos and external URLs alone", () => {
    expect(render(image, "other")).toBe("");
    expect(render(null)).toBe("");
    expect(render("https://example.invalid/file.jpg")).toBe("");
  });
});
