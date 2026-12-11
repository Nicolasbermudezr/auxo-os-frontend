import { describe, expect, it } from "vitest";

import { safeReturnPath } from "./return-to";

const ORIGIN = "https://os.auxo.co";

/** Lo que hace el callback de login con el valor validado. */
const redirectTarget = (value: unknown) => new URL(safeReturnPath(value), ORIGIN);

describe("safeReturnPath", () => {
  it.each(["/", "/projects", "/projects/123?tab=tasks", "/docs/a#section", "/requests?q=%2F%2Fevil.com"])(
    "acepta la ruta interna %j",
    (value) => {
      expect(safeReturnPath(value)).toBe(value);
    },
  );

  it.each([
    "/\t/evil.com",
    "/\t\\evil.com",
    "/\n/evil.com",
    "/\r\n/evil.com",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/a/..//evil.com",
    "/./\t/evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "evil.com",
    "",
    "/" + "a".repeat(200),
  ])("rechaza %j", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });

  it.each([undefined, null, 42, ["/projects"], { path: "/" }])("rechaza valores que no son texto (%j)", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });

  it.each(["/\t/evil.com", "/\t\\evil.com", "/a/..//evil.com", "//evil.com", "/projects", "/%2F%2Fevil.com"])(
    "la redirección resultante de %j nunca sale del origen",
    (value) => {
      expect(redirectTarget(value).origin).toBe(ORIGIN);
    },
  );
});
