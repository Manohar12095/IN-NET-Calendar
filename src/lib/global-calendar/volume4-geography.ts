import fs from "node:fs";
import path from "node:path";

export interface IsoCountryEntry {
  code: string;
  iso3: string;
  name: string;
  subdivisionCount: number;
}

export interface IsoSubdivisionEntry {
  countryCode: string;
  admin1Code: string;
  name: string;
  regionType: string;
  parentCode: string | null;
}

export interface Volume4GeographySnapshot {
  countries: IsoCountryEntry[];
  subdivisions: IsoSubdivisionEntry[];
}

export function parseVolume4Geography(
  contentOverride?: string
): Volume4GeographySnapshot {
  const raw =
    contentOverride ??
    (() => {
      const filePath = path.resolve(
        process.cwd(),
        ...["supabase", "seed", "encyclopedia", "World_Calendar_Events_Encyclopedia_V4_NEW_CONTENT_ONLY.txt"]
      );
      if (!fs.existsSync(filePath)) {
        return "";
      }
      return fs.readFileSync(filePath, "utf8");
    })();

  if (!raw) {
    return { countries: [], subdivisions: [] };
  }

  const lines = raw.split(/\r?\n/);
  const countries: IsoCountryEntry[] = [];
  const subdivisions: IsoSubdivisionEntry[] = [];

  let inSectionW = false;
  let mode: "none" | "countries" | "subdivisions" = "none";
  let currentSubdivisionCountry = "";

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!inSectionW) {
      if (/^SECTION\s+W\b/i.test(trimmed)) {
        inSectionW = true;
      }
      continue;
    }

    if (/^SECTION\s+[X-Z]\b/i.test(trimmed) || trimmed === "END OF ISO-STYLE GEOGRAPHIC INDEX") {
      break;
    }

    if (!trimmed || /^[-=_]+$/.test(trimmed)) {
      continue;
    }

    if (trimmed === "ISO 3166-1 COUNTRY / AREA DIRECTORY") {
      mode = "countries";
      continue;
    }
    if (trimmed === "ISO 3166-2 PRINCIPAL SUBDIVISION DIRECTORY") {
      mode = "subdivisions";
      continue;
    }

    if (mode === "countries") {
      const cm = trimmed.match(
        /^([A-Z]{2})\s+\|\s+([A-Z]{3})\s+\|\s+(.+?)\s+\|\s+(\d+)\s+subdivisions?$/
      );
      if (cm) {
        countries.push({
          code: cm[1]!,
          iso3: cm[2]!,
          name: cm[3]!.trim(),
          subdivisionCount: Number(cm[4]!),
        });
      }
      continue;
    }

    if (mode === "subdivisions") {
      const headerMatch = trimmed.match(/^\[(.+?)\s*\|\s*([A-Z]{2})\]$/);
      if (headerMatch) {
        currentSubdivisionCountry = headerMatch[2]!;
        continue;
      }
      const sm = trimmed.match(
        /^([A-Z]{2}-[A-Z0-9]+)\s+\|\s+(.+?)\s+\|\s+(.+?)\s+\|\s+parent=(.+)$/
      );
      if (sm) {
        const rawCode = sm[1]!.trim();
        const countryCode = currentSubdivisionCountry || rawCode.slice(0, 2);
        const parentRaw = sm[4]!.trim();
        subdivisions.push({
          countryCode,
          admin1Code: rawCode,
          name: sm[2]!.trim(),
          regionType: sm[3]!.trim().toLowerCase(),
          parentCode: parentRaw && parentRaw !== "-" ? parentRaw : null,
        });
      }
    }
  }

  return { countries, subdivisions };
}
