"use client";

import { useCallback, useEffect, useState } from "react";
import { GitMerge, MapPinned, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface GeoData {
  countries: Array<{ code: string; name: string; default_timezone: string }>;
  regions: Array<{ id: string; country_code: string; admin1_code: string; name: string }>;
  districts: Array<{ id: string; country_code: string; region_id: string | null; admin2_code: string; name: string; active: boolean; notes: string | null }>;
  localities: Array<{ id: string; name: string; country_code: string; time_zone: string }>;
}

export function AdminGeographyWorkspace() {
  const [data, setData] = useState<GeoData>({
    countries: [],
    regions: [],
    districts: [],
    localities: [],
  });
  const [countryFilter, setCountryFilter] = useState("IN");
  const [newDistrictName, setNewDistrictName] = useState("");
  const [newDistrictCode, setNewDistrictCode] = useState("");
  const [selectedRegionId, setSelectedRegionId] = useState("");
  const [oldDistrictId, setOldDistrictId] = useState("");
  const [targetDistrictId, setTargetDistrictId] = useState("");
  const [mergeNote, setMergeNote] = useState("Administrative boundary reorganization");
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/admin/geography?country=${encodeURIComponent(countryFilter)}`
    );
    if (res.ok) {
      const json = (await res.json()) as GeoData;
      setData(json);
      if (json.regions.length > 0 && !selectedRegionId) {
        setSelectedRegionId(json.regions[0]!.id);
      }
    }
  }, [countryFilter, selectedRegionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addDistrict() {
    if (!newDistrictName.trim() || !newDistrictCode.trim() || !selectedRegionId) return;
    const res = await fetch("/api/admin/geography", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "district",
        country_code: countryFilter || "IN",
        region_id: selectedRegionId,
        admin2_code: newDistrictCode.trim(),
        name: newDistrictName.trim(),
      }),
    });
    if (res.ok) {
      setNewDistrictName("");
      setNewDistrictCode("");
      setNotice("Added district cleanly.");
      await load();
    }
  }

  async function reorganizeDistrict() {
    if (!oldDistrictId || !targetDistrictId || oldDistrictId === targetDistrictId) return;
    const res = await fetch("/api/admin/geography", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "reorganize_district",
        old_district_id: oldDistrictId,
        target_district_id: targetDistrictId,
        notes: mergeNote,
      }),
    });
    if (res.ok) {
      setNotice("Reorganized district & reassigned linked events to new boundary.");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <MapPinned className="h-6 w-6 text-indigo-400" />
            Regional Calendar & Boundary Management
          </h1>
          <p className="text-xs text-zinc-400">
            Country → State/Province → District/County → Locality hierarchy with live boundary reorganization support
          </p>
        </div>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs text-white"
        >
          <option value="">All Countries ({data.countries.length})</option>
          {data.countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>
      </div>

      {notice ? (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Add District */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Add District / County</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="h-9 rounded border border-zinc-700 bg-zinc-950 px-2 text-xs text-white"
            >
              {data.regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <Input
              placeholder="District Name"
              value={newDistrictName}
              onChange={(e) => setNewDistrictName(e.target.value)}
              className="bg-zinc-950 border-zinc-700 text-white"
            />
            <Input
              placeholder="Code (e.g. KKL)"
              value={newDistrictCode}
              onChange={(e) => setNewDistrictCode(e.target.value)}
              className="bg-zinc-950 border-zinc-700 text-white"
            />
          </div>
          <Button size="sm" onClick={() => void addDistrict()} className="bg-indigo-600 text-white">
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Save District
          </Button>
        </div>

        {/* Boundary Reorganization */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
            <GitMerge className="h-4 w-4 text-amber-400" />
            Merge / Reorganize District Boundary
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={oldDistrictId}
              onChange={(e) => setOldDistrictId(e.target.value)}
              className="h-9 rounded border border-zinc-700 bg-zinc-950 px-2 text-xs text-white"
            >
              <option value="">Source / Obsolete District</option>
              {data.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.admin2_code})
                </option>
              ))}
            </select>
            <select
              value={targetDistrictId}
              onChange={(e) => setTargetDistrictId(e.target.value)}
              className="h-9 rounded border border-zinc-700 bg-zinc-950 px-2 text-xs text-white"
            >
              <option value="">Target District</option>
              {data.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.admin2_code})
                </option>
              ))}
            </select>
          </div>
          <Input
            value={mergeNote}
            onChange={(e) => setMergeNote(e.target.value)}
            placeholder="Boundary change reason..."
            className="bg-zinc-950 border-zinc-700 text-white"
          />
          <Button size="sm" onClick={() => void reorganizeDistrict()} className="bg-amber-600 text-white">
            Apply Boundary Update
          </Button>
        </div>
      </div>

      {/* Hierarchy Table */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5">
        <h3 className="text-sm font-semibold text-white mb-3">
          Districts & Administrative Regions ({data.districts.length})
        </h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.districts.map((d) => (
            <div key={d.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 flex items-center justify-between text-xs">
              <div>
                <p className="font-medium text-white">{d.name}</p>
                <p className="text-[11px] text-zinc-500">
                  {d.country_code} · Code {d.admin2_code}
                </p>
              </div>
              <Badge className={d.active ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-400"}>
                {d.active ? "Active" : "Merged"}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
