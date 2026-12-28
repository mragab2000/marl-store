import { describe, expect, it } from "vitest";
import { describeDatabaseError } from "@/lib/db-diagnostics";

const url = "mysql://shopuser:S3cret%40pw@mysql.railway.internal:3306/railway";
const failure = (cause: string) => ({ code: "P2039", meta: { driverAdapterError: { cause: { originalMessage: "pool failed to retrieve a connection from pool", cause } } } });

describe("describeDatabaseError", () => {
  it("shows the driver's reason and where the app tried to connect", () => {
    expect(describeDatabaseError(failure("connect ECONNREFUSED 10.0.0.1:3306"), url)).toEqual({
      code: "P2039",
      reason: "connect ECONNREFUSED 10.0.0.1:3306",
      target: { host: "mysql.railway.internal", port: "3306", database: "railway", allowPublicKeyRetrieval: "true" },
    });
  });
  it("never shows the user name, password or full address", () => {
    const text = JSON.stringify(describeDatabaseError(failure(`Access denied for user 'shopuser' S3cret@pw S3cret%40pw ${url}`), url));
    expect(text).not.toMatch(/shopuser|S3cret|mysql:\/\//);
  });
  it.each(["", "not an address", "${{MySQL.MYSQL_URL}}"])("survives a DATABASE_URL of '%s'", (raw) => {
    expect(describeDatabaseError(new Error("boom S3cret"), raw)).toEqual({ code: "none", reason: "Error", target: "DATABASE_URL is missing or is not a valid address" });
  });
});
