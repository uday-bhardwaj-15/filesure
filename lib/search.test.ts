import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import {
  searchCompanies,
  type Company,
  type SearchMatchKind,
  type SearchResponse,
} from "./search";

type CsvRow = {
  company_number: string;
  name: string;
  old_name: string;
  state: string;
  incorporated: string;
  status: string;
  paid_up_capital_inr: string;
};

const TIER_RANK: Record<SearchMatchKind, number> = {
  number: 0,
  exact: 1,
  starts: 2,
  contains: 3,
  close: 4,
  none: 5,
};

function loadCompanies(): Company[] {
  const csvPath = path.join(process.cwd(), "data/companies.csv");
  const raw = fs.readFileSync(csvPath, "utf8");
  const parsed = Papa.parse<CsvRow>(raw, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    throw new Error(`CSV parse errors: ${JSON.stringify(parsed.errors)}`);
  }

  return parsed.data.map((row) => ({
    company_number: row.company_number,
    name: row.name,
    old_name: row.old_name,
    state: row.state,
    incorporated: row.incorporated,
    status: row.status,
    paid_up_capital_inr: Number(row.paid_up_capital_inr),
  }));
}

const companies = loadCompanies();

function cins(response: SearchResponse): string[] {
  return response.results.map((item) => item.company.company_number);
}

function assertUniqueCins(response: SearchResponse): void {
  const ids = cins(response);
  expect(new Set(ids).size).toBe(ids.length);
}

function assertTierOrder(response: SearchResponse): void {
  for (let i = 1; i < response.results.length; i += 1) {
    const prev = response.results[i - 1];
    const curr = response.results[i];
    expect(TIER_RANK[prev.match]).toBeLessThanOrEqual(TIER_RANK[curr.match]);
    if (prev.match === curr.match) {
      const prevIsOld = prev.oldName !== undefined ? 1 : 0;
      const currIsOld = curr.oldName !== undefined ? 1 : 0;
      expect(prevIsOld).toBeLessThanOrEqual(currIsOld);
    }
  }
}

describe("searchCompanies (real 600-row dataset)", () => {
  it("loads all 600 real company rows from data/companies.csv", () => {
    expect(companies).toHaveLength(600);
    expect(companies.every((c) => Number.isFinite(c.paid_up_capital_inr))).toBe(
      true
    );
  });

  describe("1. empty and whitespace-only queries", () => {
    it("returns all 600 rows with match 'none' and hiddenByFilters 0", () => {
      for (const query of ["", "   ", "\t\n  "]) {
        const res = searchCompanies(companies, query);
        expect(res.results).toHaveLength(600);
        expect(res.hiddenByFilters).toBe(0);
        assertUniqueCins(res);
        expect(
          res.results.every(
            (item) => item.match === "none" && item.oldName === undefined
          )
        ).toBe(true);
      }
    });

    it("applies state, status, and combined filters with hiddenByFilters 0", () => {
      const mh = searchCompanies(companies, "", { state: "Maharashtra" });
      expect(mh.results).toHaveLength(60);
      expect(mh.hiddenByFilters).toBe(0);
      expect(
        mh.results.every(
          (item) =>
            item.company.state === "Maharashtra" && item.match === "none"
        )
      ).toBe(true);

      const active = searchCompanies(companies, "   ", { status: "Active" });
      expect(active.results).toHaveLength(339);
      expect(active.hiddenByFilters).toBe(0);
      expect(
        active.results.every(
          (item) => item.company.status === "Active" && item.match === "none"
        )
      ).toBe(true);

      const mhActive = searchCompanies(companies, "\t", {
        state: "Maharashtra",
        status: "Active",
      });
      expect(mhActive.results).toHaveLength(32);
      expect(mhActive.hiddenByFilters).toBe(0);
      expect(
        mhActive.results.every(
          (item) =>
            item.company.state === "Maharashtra" &&
            item.company.status === "Active" &&
            item.match === "none"
        )
      ).toBe(true);
    });
  });

  describe("2. full company number matching", () => {
    it("matches exact, lowercase, and spaced/hyphenated CINs as 'number' ranked first", () => {
      const variants = [
        "U63241UP2023PTC100000",
        "u63241up2023ptc100000",
        "u63241 up 2023-ptc-100000",
        "  U63241 - UP 2023 PTC 100000  ",
      ];

      for (const query of variants) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(
          "U63241UP2023PTC100000"
        );
        expect(res.results[0].match).toBe("number");
        expect(res.results[0].oldName).toBeUndefined();
        expect(res.hiddenByFilters).toBe(0);
        assertUniqueCins(res);
      }
    });

    it("does not populate oldName when matching a row with old_name by full CIN", () => {
      const res = searchCompanies(companies, "U91543WB1991PTC100411");
      expect(res.results).toHaveLength(1);
      expect(res.results[0].company.company_number).toBe(
        "U91543WB1991PTC100411"
      );
      expect(res.results[0].match).toBe("number");
      expect(res.results[0].oldName).toBeUndefined();
    });
  });

  describe("3. partial company number matching", () => {
    it("matches distinctive numeric and alphanumeric CIN substrings as 'number'", () => {
      const expectedSingle: Array<[string, string]> = [
        ["100000", "U63241UP2023PTC100000"],
        ["PTC100411", "U91543WB1991PTC100411"],
        ["U91543", "U91543WB1991PTC100411"],
        ["MH2014PLC", "U86586MH2014PLC102740"],
        ["mh2014plc", "U86586MH2014PLC102740"],
        ["mh 2014-plc", "U86586MH2014PLC102740"],
      ];

      for (const [query, expectedCin] of expectedSingle) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(expectedCin);
        expect(res.results[0].match).toBe("number");
        assertUniqueCins(res);
      }
    });

    it("matches multiple rows for broader partial CIN queries like '2023PTC'", () => {
      const res = searchCompanies(companies, "2023PTC");
      const numberMatches = res.results.filter((r) => r.match === "number");
      expect(numberMatches).toHaveLength(14);
      expect(
        numberMatches.every((r) => r.company.company_number.includes("2023PTC"))
      ).toBe(true);
      assertUniqueCins(res);
      assertTierOrder(res);
    });

    it("does not treat a single letter like 'u' as a number match for all rows", () => {
      const res = searchCompanies(companies, "u");
      expect(res.results.filter((r) => r.match === "number")).toHaveLength(0);
    });
  });

  describe("4. exact name matching", () => {
    it("matches with Private Limited, Pvt Ltd, Limited, and without legal ending", () => {
      const indrayaniQueries = [
        "Indrayani Chemicals Private Limited",
        "Indrayani Chemicals Pvt Ltd",
        "indrayani chemicals pvt. ltd.",
        "Indrayani Chemicals",
      ];

      for (const query of indrayaniQueries) {
        const res = searchCompanies(companies, query);
        const exactCins = res.results
          .filter((r) => r.match === "exact")
          .map((r) => r.company.company_number)
          .sort();
        expect(exactCins).toEqual([
          "U28295RJ2014PTC169596",
          "U56674RJ1991PTC160417",
          "U92391RJ2004PTC176994",
        ]);
        assertTierOrder(res);
      }

      const taranginiLimited = searchCompanies(
        companies,
        "Tarangini Chemicals Limited"
      );
      const exactTarangini = taranginiLimited.results
        .filter((r) => r.match === "exact")
        .map((r) => r.company.company_number)
        .sort();
      expect(exactTarangini).toEqual([
        "U35068KA2008PTC180282",
        "U77309DL1993PLC147676",
        "U78103KL2005PLC104247",
      ]);
      assertTierOrder(taranginiLimited);
    });

    it("matches (India) parentheses and plain India identically as 'exact'", () => {
      const withParens = searchCompanies(
        companies,
        "Indrayani Packaging (India) Private Limited"
      );
      const withoutParens = searchCompanies(
        companies,
        "Indrayani Packaging India Private Limited"
      );

      for (const res of [withParens, withoutParens]) {
        const exactCins = res.results
          .filter((r) => r.match === "exact")
          .map((r) => r.company.company_number)
          .sort();
        expect(exactCins).toEqual([
          "U80723TN2002PTC165623",
          "U89691DL2001PTC106302",
        ]);
        assertTierOrder(res);
      }
    });
  });

  describe("5. starts-with, contains, and tier ranking order", () => {
    it("matches starts-with results for 'Bluepeak'", () => {
      const res = searchCompanies(companies, "Bluepeak");
      const starts = res.results.filter((r) => r.match === "starts");
      expect(starts).toHaveLength(25);

      const currentStarts = starts.filter((r) => r.oldName === undefined);
      const oldStarts = starts.filter((r) => r.oldName !== undefined);
      expect(currentStarts).toHaveLength(24);
      expect(
        currentStarts.every((r) =>
          r.company.name.toLowerCase().startsWith("bluepeak")
        )
      ).toBe(true);
      expect(oldStarts.map((r) => r.company.company_number)).toEqual([
        "U17006TN2015PTC180967",
      ]);
      expect(oldStarts[0].oldName).toBe("Bluepeak Chemicals Pvt Ltd");
      assertUniqueCins(res);
      assertTierOrder(res);
    });

    it("ranks exact ahead of starts for 'Bluepeak Trading'", () => {
      const res = searchCompanies(companies, "Bluepeak Trading");
      expect(res.results.slice(0, 2).map((r) => r.match)).toEqual([
        "exact",
        "exact",
      ]);
      expect(
        res.results
          .slice(0, 2)
          .map((r) => r.company.company_number)
          .sort()
      ).toEqual(["U15116WB1993PTC101096", "U97771WB2000PTC128496"]);
      expect(res.results[2].company.company_number).toBe(
        "U82471KL2017PTC178090"
      );
      expect(res.results[2].match).toBe("starts");
      assertTierOrder(res);
    });

    it("matches contains results for 'Trading' and ranks current name above old name", () => {
      const res = searchCompanies(companies, "Trading");
      const containsItems = res.results.filter((r) => r.match === "contains");
      const currentContains = containsItems.filter(
        (r) => r.oldName === undefined
      );
      const oldContains = containsItems.filter((r) => r.oldName !== undefined);

      expect(currentContains).toHaveLength(48);
      expect(oldContains).toHaveLength(7);
      assertUniqueCins(res);
      assertTierOrder(res);
    });

    it("enforces number > exact > starts > contains > close ordering across queries", () => {
      const tierSamples: Array<[string, SearchMatchKind]> = [
        ["U63241UP2023PTC100000", "number"],
        ["Indrayani Chemicals", "exact"],
        ["Bluepeak", "starts"],
        ["Trading", "contains"],
        ["kaverya", "close"],
      ];

      for (const [query, expectedTier] of tierSamples) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThan(0);
        expect(res.results[0].match).toBe(expectedTier);
        assertTierOrder(res);
        assertUniqueCins(res);
      }

      const mixed = searchCompanies(companies, "Indrayani Chemicals");
      expect(mixed.results.map((r) => r.match).slice(0, 5)).toEqual([
        "exact",
        "exact",
        "exact",
        "starts",
        "starts",
      ]);
      assertTierOrder(mixed);
    });
  });

  describe("6. typos", () => {
    it.each([
      ["kaverya", "Kaveriya", "U63583TN2003PTC100274"],
      ["vasundra", "Vasundhra", "U37014TN1989PTC105069"],
      ["sahyadrya", "Sahyadriya", "U17981RJ2009PTC100822"],
      ["falconri", "Falconry", "U53131KA2023PTC103014"],
    ])(
      "finds %s companies for typo query '%s'",
      (query, expectedBrand, expectedCin) => {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThan(0);
        expect(res.results[0].match).toBe("close");
        expect(
          res.results[0].company.name.toLowerCase().startsWith(
            expectedBrand.toLowerCase()
          )
        ).toBe(true);
        expect(cins(res)).toContain(expectedCin);
        assertUniqueCins(res);
        assertTierOrder(res);
      }
    );
  });

  describe("7. swapped letters / transpositions", () => {
    it.each([
      ["bluepaek", "Bluepeak", "U26441RJ1988PLC100137"],
      ["jaldahra", "Jaldhara", "U70611TG2018PTC112467"],
      ["mnahtan", "Manthan", "U16488TG1997PTC100685"],
    ])(
      "finds %s companies for transposition query '%s'",
      (query, expectedBrand, expectedCin) => {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThan(0);
        expect(res.results[0].match).toBe("close");
        expect(
          res.results[0].company.name.toLowerCase().startsWith(
            expectedBrand.toLowerCase()
          )
        ).toBe(true);
        expect(cins(res)).toContain(expectedCin);
        assertUniqueCins(res);
        assertTierOrder(res);
      }
    );
  });

  describe("8. missing space and split word", () => {
    it("matches missing-space queries", () => {
      const bluepeak = searchCompanies(companies, "bluepeaktrading");
      expect(cins(bluepeak)).toContain("U15116WB1993PTC101096");
      expect(cins(bluepeak)).toContain("U97771WB2000PTC128496");
      expect(cins(bluepeak)).toContain("U82471KL2017PTC178090");
      assertUniqueCins(bluepeak);

      const girnar = searchCompanies(companies, "girnarinfra");
      expect(cins(girnar)).toContain("U75355DL2019PLC103562");
      expect(cins(girnar)).toContain("U67470KL2012PTC111371");
      expect(cins(girnar)).toContain("U18004TN2023PTC141237");
      assertUniqueCins(girnar);

      const everline = searchCompanies(companies, "everlinefoods");
      const found = everline.results.find(
        (r) => r.company.company_number === "U91543WB1991PTC100411"
      );
      expect(found).toBeDefined();
      expect(found?.oldName).toBe("Everline Foods Pvt Ltd");
      assertUniqueCins(everline);
    });

    it("matches split-word queries", () => {
      const bluePeak = searchCompanies(companies, "blue peak");
      expect(cins(bluePeak)).toContain("U26441RJ1988PLC100137");
      expect(cins(bluePeak)).toContain("U15116WB1993PTC101096");
      assertUniqueCins(bluePeak);

      const vasunDhra = searchCompanies(companies, "vasun dhra");
      expect(cins(vasunDhra)).toContain("U86586MH2014PLC102740");
      expect(cins(vasunDhra)).toContain("U37014TN1989PTC105069");
      assertUniqueCins(vasunDhra);
    });
  });

  describe("9. old name matching and current-over-old precedence", () => {
    it("finds U91543WB1991PTC100411 when searching 'Everline Foods'", () => {
      const res = searchCompanies(companies, "Everline Foods");
      expect(res.results.length).toBeGreaterThanOrEqual(1);
      expect(res.results[0].company.company_number).toBe(
        "U91543WB1991PTC100411"
      );
      expect(res.results[0].match).toBe("exact");
      expect(res.results[0].oldName).toBe("Everline Foods Pvt Ltd");
      assertUniqueCins(res);
    });

    it("finds both old_name rows for 'Lotusfield Healthcare' ranked below current name", () => {
      const res = searchCompanies(companies, "Lotusfield Healthcare");
      expect(res.results[0].company.company_number).toBe(
        "U90022DL2017PTC126578"
      );
      expect(res.results[0].match).toBe("exact");
      expect(res.results[0].oldName).toBeUndefined();

      const oldMatches = res.results.filter(
        (r) => r.oldName === "Lotusfield Healthcare Pvt Ltd"
      );
      expect(oldMatches.map((r) => r.company.company_number).sort()).toEqual([
        "U60065GJ2012PTC149868",
        "U95186RJ1992PTC115207",
      ]);
      expect(oldMatches.every((r) => r.match === "exact")).toBe(true);
      assertTierOrder(res);
      assertUniqueCins(res);
    });

    it("ranks current name above matching old_name for 'Udayan Healthcare Limited'", () => {
      const res = searchCompanies(companies, "Udayan Healthcare Limited");
      const currentExact = res.results.slice(0, 4);
      expect(
        currentExact.every(
          (r) => r.match === "exact" && r.oldName === undefined
        )
      ).toBe(true);
      expect(
        currentExact.map((r) => r.company.company_number).sort()
      ).toEqual([
        "U31713TG2013PTC153841",
        "U36867UP2001PLC136990",
        "U42279DL2015PLC104384",
        "U77644KL2022PTC152334",
      ]);

      expect(res.results[4].company.company_number).toBe(
        "U86586MH2014PLC102740"
      );
      expect(res.results[4].match).toBe("exact");
      expect(res.results[4].oldName).toBe("Udayan Healthcare Limited");
      assertTierOrder(res);
      assertUniqueCins(res);
    });

    it("ranks current exact > old exact > current starts for 'Indrayani Healthcare'", () => {
      const res = searchCompanies(companies, "Indrayani Healthcare");
      expect(
        res.results
          .slice(0, 2)
          .map((r) => r.company.company_number)
          .sort()
      ).toEqual(["U76948MH1992PTC107398", "U85430KL1987PTC142059"]);
      expect(
        res.results
          .slice(0, 2)
          .every((r) => r.match === "exact" && r.oldName === undefined)
      ).toBe(true);

      expect(
        res.results
          .slice(2, 4)
          .map((r) => r.company.company_number)
          .sort()
      ).toEqual(["U24017WB2005PTC127948", "U28050GJ2000PTC178227"]);
      expect(
        res.results
          .slice(2, 4)
          .every(
            (r) =>
              r.match === "exact" &&
              r.oldName === "Indrayani Healthcare Private Limited"
          )
      ).toBe(true);

      expect(res.results[4].company.company_number).toBe(
        "U23979UP2017PTC128770"
      );
      expect(res.results[4].match).toBe("starts");
      expect(res.results[4].oldName).toBeUndefined();
      assertTierOrder(res);
      assertUniqueCins(res);
    });

    it("deduplicates dual current+old matches keeping the better tier or current name on tie", () => {
      const tie = searchCompanies(companies, "Nilgirica");
      const tieRows = tie.results.filter(
        (r) => r.company.company_number === "U89543RJ2020PTC122468"
      );
      expect(tieRows).toHaveLength(1);
      expect(tieRows[0].match).toBe("starts");
      expect(tieRows[0].oldName).toBeUndefined();

      const betterOld = searchCompanies(companies, "Nilgirica Foods");
      const betterOldRows = betterOld.results.filter(
        (r) => r.company.company_number === "U89543RJ2020PTC122468"
      );
      expect(betterOldRows).toHaveLength(1);
      expect(betterOldRows[0].match).toBe("exact");
      expect(betterOldRows[0].oldName).toBe("Nilgirica Foods Private Limited");
      assertTierOrder(betterOld);
    });
  });

  describe("10. near-twins and exact duplicates", () => {
    it("returns all 3 distinct CINs for 'Indrayani Chemicals Private Limited' in Rajasthan", () => {
      const res = searchCompanies(
        companies,
        "Indrayani Chemicals Private Limited",
        { state: "Rajasthan" }
      );
      const exactCins = res.results
        .filter((r) => r.match === "exact")
        .map((r) => r.company.company_number)
        .sort();
      expect(exactCins).toEqual([
        "U28295RJ2014PTC169596",
        "U56674RJ1991PTC160417",
        "U92391RJ2004PTC176994",
      ]);
      assertUniqueCins(res);
      assertTierOrder(res);
    });

    it("finds both Indrayani Packaging (India) and India variants", () => {
      const res = searchCompanies(companies, "Indrayani Packaging India");
      const exactCins = res.results
        .filter((r) => r.match === "exact")
        .map((r) => r.company.company_number)
        .sort();
      expect(exactCins).toEqual([
        "U80723TN2002PTC165623",
        "U89691DL2001PTC106302",
      ]);
      assertUniqueCins(res);
    });

    it("returns all 5 exact duplicates for 'Manthan Logistics Private Limited'", () => {
      const res = searchCompanies(
        companies,
        "Manthan Logistics Private Limited"
      );
      const exactRows = res.results.filter((r) => r.match === "exact");
      const exactPrivateLimitedCins = exactRows
        .filter((r) => r.company.name === "Manthan Logistics Private Limited")
        .map((r) => r.company.company_number)
        .sort();
      expect(exactPrivateLimitedCins).toEqual([
        "U10578RJ2006PTC147813",
        "U16488TG1997PTC100685",
        "U36240MH2012PTC125756",
        "U41667KA1994PTC104110",
        "U98736TG2000PTC157129",
      ]);
      // Legal ending is stripped for matching, so Manthan Logistics Limited shares the same core.
      expect(
        exactRows.map((r) => r.company.company_number).sort()
      ).toEqual([
        "U10105KL2018PLC137675",
        "U10578RJ2006PTC147813",
        "U16488TG1997PTC100685",
        "U36240MH2012PTC125756",
        "U41667KA1994PTC104110",
        "U98736TG2000PTC157129",
      ]);
      assertUniqueCins(res);
      assertTierOrder(res);
    });
  });

  describe("11. nonsense queries", () => {
    it.each(["zzzzqqqqxxxx", "xkcd999", "qwertyuiopasdf"])(
      "returns zero results and hiddenByFilters 0 for '%s'",
      (query) => {
        expect(searchCompanies(companies, query)).toEqual({
          results: [],
          hiddenByFilters: 0,
        });
        expect(
          searchCompanies(companies, query, {
            state: "Maharashtra",
            status: "Active",
          })
        ).toEqual({
          results: [],
          hiddenByFilters: 0,
        });
      }
    );
  });

  describe("12. edge inputs and immutability", () => {
    it.each(["Private Limited", "Pvt Ltd", "Limited", "LLP"])(
      "does not match rows for legal ending only query '%s'",
      (query) => {
        expect(searchCompanies(companies, query)).toEqual({
          results: [],
          hiddenByFilters: 0,
        });
      }
    );

    it.each(["()---", "...", "&", "   , . /  "])(
      "returns empty results for punctuation-only query '%s'",
      (query) => {
        expect(searchCompanies(companies, query)).toEqual({
          results: [],
          hiddenByFilters: 0,
        });
      }
    );

    it("handles very long 500+ character queries safely", () => {
      const longNonsense = "x".repeat(600);
      expect(searchCompanies(companies, longNonsense)).toEqual({
        results: [],
        hiddenByFilters: 0,
      });

      const longRepeated = "bluepeak ".repeat(80);
      expect(() => searchCompanies(companies, longRepeated)).not.toThrow();
    });

    it("never mutates the input companies array or any company object", () => {
      const workingCopy: Company[] = companies.map((c) => ({ ...c }));
      const snapshot = JSON.stringify(workingCopy);

      searchCompanies(workingCopy, "");
      searchCompanies(workingCopy, "U63241UP2023PTC100000");
      searchCompanies(workingCopy, "Indrayani Chemicals", {
        state: "Rajasthan",
        status: "Active",
      });
      searchCompanies(workingCopy, "kaverya");
      searchCompanies(workingCopy, "Everline Foods");
      searchCompanies(workingCopy, "x".repeat(600));

      expect(JSON.stringify(workingCopy)).toBe(snapshot);
    });
  });

  describe("13. filters hiding matches (hiddenByFilters)", () => {
    it("counts exact matches hidden by single filter, combined filters, and zero visible results", () => {
      const unfiltered = searchCompanies(companies, "Indrayani Chemicals");
      expect(unfiltered.results).toHaveLength(5);
      expect(unfiltered.hiddenByFilters).toBe(0);

      const singleState = searchCompanies(companies, "Indrayani Chemicals", {
        state: "Rajasthan",
      });
      expect(singleState.results).toHaveLength(4);
      expect(singleState.hiddenByFilters).toBe(1);

      const combined = searchCompanies(companies, "Indrayani Chemicals", {
        state: "Rajasthan",
        status: "Active",
      });
      expect(combined.results).toHaveLength(2);
      expect(combined.hiddenByFilters).toBe(3);

      const noneVisibleState = searchCompanies(
        companies,
        "Indrayani Chemicals",
        { state: "Maharashtra" }
      );
      expect(noneVisibleState.results).toEqual([]);
      expect(noneVisibleState.hiddenByFilters).toBe(5);

      const noneVisibleCombined = searchCompanies(
        companies,
        "Indrayani Chemicals",
        { state: "Rajasthan", status: "Strike Off" }
      );
      expect(noneVisibleCombined.results).toEqual([]);
      expect(noneVisibleCombined.hiddenByFilters).toBe(5);
    });

    it("counts hidden matches for old-name and company-number queries when 0 rows pass filters", () => {
      const oldHidden = searchCompanies(companies, "Everline Foods", {
        state: "Maharashtra",
      });
      expect(oldHidden.results).toEqual([]);
      expect(oldHidden.hiddenByFilters).toBe(1);

      const cinHidden = searchCompanies(companies, "U63241UP2023PTC100000", {
        state: "Maharashtra",
        status: "Active",
      });
      expect(cinHidden.results).toEqual([]);
      expect(cinHidden.hiddenByFilters).toBe(1);
    });
  });

  describe("14. regressions: mid-typing suffixes, reversed word order, and noise guards", () => {
    it.each([
      "everline foods pvt",
      "everline foods pvt l",
      "everline foods pvt lt",
    ])("keeps matching Everline Foods while mid-typing '%s'", (query) => {
      const res = searchCompanies(companies, query);
      expect(res.results).toHaveLength(1);
      expect(res.results[0].company.company_number).toBe(
        "U91543WB1991PTC100411"
      );
      expect(res.results[0].oldName).toBe("Everline Foods Pvt Ltd");
      assertUniqueCins(res);
    });

    it.each([
      "indrayani chemicals priv",
      "indrayani chemicals private",
      "indrayani chemicals private lim",
    ])("keeps matching Indrayani Chemicals while mid-typing '%s'", (query) => {
      const res = searchCompanies(companies, query);
      expect(cins(res).sort()).toEqual([
        "U25393KL2019PTC110686",
        "U26723RJ1993PLC130688",
        "U28295RJ2014PTC169596",
        "U56674RJ1991PTC160417",
        "U92391RJ2004PTC176994",
      ]);
      assertUniqueCins(res);
      assertTierOrder(res);
    });

    it("matches reversed word order for 'Chemicals Indrayani', 'Trading Bluepeak', and 'Foods Everline'", () => {
      const indrayani = searchCompanies(companies, "Chemicals Indrayani");
      expect(cins(indrayani).sort()).toEqual([
        "U25393KL2019PTC110686",
        "U26723RJ1993PLC130688",
        "U28295RJ2014PTC169596",
        "U56674RJ1991PTC160417",
        "U92391RJ2004PTC176994",
      ]);
      assertUniqueCins(indrayani);
      assertTierOrder(indrayani);

      const bluepeak = searchCompanies(companies, "Trading Bluepeak");
      expect(cins(bluepeak).sort()).toEqual([
        "U15116WB1993PTC101096",
        "U82471KL2017PTC178090",
        "U97771WB2000PTC128496",
      ]);
      assertUniqueCins(bluepeak);
      assertTierOrder(bluepeak);

      const everline = searchCompanies(companies, "Foods Everline");
      expect(everline.results).toHaveLength(1);
      expect(everline.results[0].company.company_number).toBe(
        "U91543WB1991PTC100411"
      );
      expect(everline.results[0].oldName).toBe("Everline Foods Pvt Ltd");
    });

    it.each(["indrayani x", "bluepeak z"])(
      "does not flood unrelated brand rows for trailing random letter '%s'",
      (query) => {
        expect(searchCompanies(companies, query)).toEqual({
          results: [],
          hiddenByFilters: 0,
        });
      }
    );

    it("does not match 'Lotusfield Logistics' across a word boundary for 2-letter 'DL'", () => {
      const res = searchCompanies(companies, "DL");
      expect(cins(res)).not.toContain("U53453DL2009PTC138771");
      expect(res).toEqual({ results: [], hiddenByFilters: 0 });
    });
  });

  describe("15. company number ranking and fuzzy matching", () => {
    it("ranks full company numbers first as 'number' with no oldName or duplicates", () => {
      for (const cin of ["U63241UP2023PTC100000", "U91543WB1991PTC100411"]) {
        const res = searchCompanies(companies, cin);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(cin);
        expect(res.results[0].match).toBe("number");
        expect(res.results[0].oldName).toBeUndefined();
        expect(res.results.every((r) => r.match !== "exact")).toBe(true);
        assertUniqueCins(res);
        assertTierOrder(res);
      }
    });

    it("ranks partial company numbers (includes) as 'number' ahead of any 'close' matches", () => {
      const singles: Array<[string, string]> = [
        ["100411", "U91543WB1991PTC100411"],
        ["PTC100411", "U91543WB1991PTC100411"],
        ["MH2014PLC", "U86586MH2014PLC102740"],
      ];

      for (const [query, expectedCin] of singles) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(expectedCin);
        expect(res.results[0].match).toBe("number");
        expect(res.results.every((r) => r.match !== "exact")).toBe(true);
        assertUniqueCins(res);
        assertTierOrder(res);
      }

      const broad = searchCompanies(companies, "2023PTC");
      const numberMatches = broad.results.filter((r) => r.match === "number");
      expect(numberMatches).toHaveLength(14);
      expect(
        numberMatches.every((r) => r.company.company_number.includes("2023PTC"))
      ).toBe(true);
      expect(broad.results.every((r) => r.match !== "exact")).toBe(true);
      assertUniqueCins(broad);
      assertTierOrder(broad);
    });

    it("normalizes lowercase, spaces, and hyphens for full numbers", () => {
      const cases: Array<[string, string]> = [
        ["u63241 up 2023-ptc-100000", "U63241UP2023PTC100000"],
        ["  u91543-wb 1991-ptc 100411  ", "U91543WB1991PTC100411"],
      ];

      for (const [query, expectedCin] of cases) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(expectedCin);
        expect(res.results[0].match).toBe("number");
        expect(res.results[0].oldName).toBeUndefined();
        assertUniqueCins(res);
        assertTierOrder(res);
      }
    });

    it("ranks one wrong digit as 'close' (never 'exact' or 'number')", () => {
      const res = searchCompanies(companies, "U63241UP2023PTC100009");
      expect(res.results.length).toBeGreaterThanOrEqual(1);
      expect(res.results[0].company.company_number).toBe(
        "U63241UP2023PTC100000"
      );
      expect(res.results[0].match).toBe("close");
      expect(
        res.results.every((r) => r.match !== "exact" && r.match !== "number")
      ).toBe(true);
      assertUniqueCins(res);
      assertTierOrder(res);
    });

    it("handles one missing, extra, or swapped character on nearly full numbers", () => {
      // Missing character in the middle hits Rank 3 (isOneEditOrSwap) -> "close".
      const closeCases: string[] = [
        "U63241UP2023PT100000", // 1 missing char (C)
        "U63241UP2023PTC1000001", // 1 extra digit
        "U63241UP2032PTC100000", // 1 swapped digit pair
      ];

      for (const query of closeCases) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(
          "U63241UP2023PTC100000"
        );
        expect(res.results[0].match).toBe("close");
        expect(
          res.results.every((r) => r.match !== "exact" && r.match !== "number")
        ).toBe(true);
        assertUniqueCins(res);
        assertTierOrder(res);
      }

      // Trailing-missing digit is a literal substring, so Rank 2 ("number") wins over Rank 3.
      const prefix = searchCompanies(companies, "U63241UP2023PTC10000");
      expect(prefix.results.length).toBeGreaterThanOrEqual(1);
      expect(prefix.results[0].company.company_number).toBe(
        "U63241UP2023PTC100000"
      );
      expect(prefix.results[0].match).toBe("number");
      assertUniqueCins(prefix);
      assertTierOrder(prefix);
    });

    it("matches digits missing in the middle via fuzzy number Fuse as 'close'", () => {
      for (const query of ["U63241UP23PTC100000", "U63241UPPTC100000"]) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(
          "U63241UP2023PTC100000"
        );
        expect(res.results[0].match).toBe("close");
        expect(
          res.results.every((r) => r.match !== "exact" && r.match !== "number")
        ).toBe(true);
        assertUniqueCins(res);
        assertTierOrder(res);
      }
    });

    it("ranks each swapped near-identical GJ1988PTC twin first as 'close' with no duplicates", () => {
      const twinCases: Array<[string, string]> = [
        ["U49588GJ1988PTC107672", "U49858GJ1988PTC107672"],
        ["U49583GJ1988PTC142196", "U49853GJ1988PTC142196"],
        ["U49858GJ1988PTC107627", "U49858GJ1988PTC107672"],
        ["U49853GJ1988PTC142169", "U49853GJ1988PTC142196"],
      ];

      for (const [query, expectedCin] of twinCases) {
        const res = searchCompanies(companies, query);
        expect(res.results.length).toBeGreaterThanOrEqual(1);
        expect(res.results[0].company.company_number).toBe(expectedCin);
        expect(res.results[0].match).toBe("close");
        expect(
          res.results.every((r) => r.match !== "exact" && r.match !== "number")
        ).toBe(true);
        assertUniqueCins(res);
        assertTierOrder(res);
      }
    });

    it.each([
      "999999999999999999999",
      "zzzz9999xxxx",
      "1234567890",
      "99999",
    ])("returns zero results for nonsense number '%s'", (query) => {
      expect(searchCompanies(companies, query)).toEqual({
        results: [],
        hiddenByFilters: 0,
      });
    });

    it("applies state filters and counts hiddenByFilters on fuzzy number matches", () => {
      const res = searchCompanies(companies, "U63241UP2023PTC100009", {
        state: "Maharashtra",
      });
      expect(res.results).toEqual([]);
      expect(res.hiddenByFilters).toBe(1);
    });
  });
});
