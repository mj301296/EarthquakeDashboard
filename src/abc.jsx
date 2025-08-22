import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar,
  PieChart, Pie, Cell,
  AreaChart, Area
} from "recharts";

export default function EarthquakeDashboard() {
  const [data, setData] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      const res = await axios.get("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson");
      setData(res.data.features);
    };
    fetchData();
  }, []);

  // --- 1. Filtering (mag > 4)
  const filtered = data.filter(eq => eq.properties.mag > 4);

  // --- 2. Aggregation (count per country/region - simple split by last word)
  const counts = Object.values(data.reduce((acc, eq) => {
    const place = eq.properties.place || "Unknown";
    const region = place.split(", ").pop();
    acc[region] = (acc[region] || 0) + 1;
    return acc;
  }, {})).map((count, i) => ({ name: Object.keys(data.reduce((acc, eq) => {
    const place = eq.properties.place || "Unknown";
    const region = place.split(", ").pop();
    acc[region] = (acc[region] || 0) + 1;
    return acc;
  }, {}))[i], count }));

  // --- 3. Binning magnitudes
  const bins = { "<3": 0, "3-5": 0, "5-7": 0, ">7": 0 };
  data.forEach(eq => {
    const m = eq.properties.mag;
    if (m < 3) bins["<3"]++;
    else if (m < 5) bins["3-5"]++;
    else if (m < 7) bins["5-7"]++;
    else bins[">7"]++;
  });
  const magBins = Object.entries(bins).map(([range, value]) => ({ range, value }));

  // --- 4. Sorting (top 10 strongest)
  const top10 = [...data]
    .sort((a, b) => b.properties.mag - a.properties.mag)
    .slice(0, 10)
    .map(eq => ({
      id: eq.id,
      mag: eq.properties.mag,
      place: eq.properties.place
    }));

  // --- 5. Smoothing (moving avg per 5 samples)
  const magnitudes = data.map((eq, i) => ({
    time: new Date(eq.properties.time).toLocaleTimeString(),
    mag: eq.properties.mag
  }));
  const smoothed = magnitudes.map((d, i, arr) => {
    const slice = arr.slice(Math.max(0, i - 4), i + 1);
    const avg = slice.reduce((s, v) => s + v.mag, 0) / slice.length;
    return { time: d.time, avg };
  });

  // --- 6. Derived fields (energy from magnitude)
  const derived = data.map(eq => ({
    id: eq.id,
    mag: eq.properties.mag,
    energy: Math.pow(10, 1.5 * eq.properties.mag) // Richter → joules approx
  }));

  // --- 7. Merging/joining (mock population density join)
  const populations = { Japan: 347, Chile: 25, Alaska: 1.3 }; // people/km²
  const joined = data.map(eq => {
    const region = (eq.properties.place || "Unknown").split(", ").pop();
    return {
      id: eq.id,
      region,
      mag: eq.properties.mag,
      popDensity: populations[region] || 0
    };
  });

  // --- 8. Normalizing magnitudes (0–1)
  const maxMag = Math.max(...data.map(eq => eq.properties.mag || 0), 1);
  const normalized = data.map(eq => ({
    id: eq.id,
    mag: eq.properties.mag,
    norm: (eq.properties.mag || 0) / maxMag
  }));

  // --- 9. Outlier detection (mag > 7)
  const outliers = data.filter(eq => eq.properties.mag > 7).map(eq => ({
    id: eq.id,
    mag: eq.properties.mag,
    place: eq.properties.place
  }));

  // --- 10. Real-time vs Historical (split)
  const now = Date.now();
  const live = data.filter(eq => now - eq.properties.time < 3600 * 1000); // last 1h
  const historical = data.filter(eq => now - eq.properties.time >= 3600 * 1000);

  return (
    <div className="p-4 grid grid-cols-2 gap-6">
      {/* 1. Filter */}
      <BarChart width={400} height={300} data={filtered}>
        <XAxis dataKey="id" hide /><YAxis /><Tooltip /><Bar dataKey="properties.mag" fill="#8884d8" />
      </BarChart>

      {/* 2. Aggregation */}
      <BarChart width={400} height={300} data={counts}>
        <XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="count" fill="#82ca9d" />
      </BarChart>

      {/* 3. Binning */}
      <PieChart width={400} height={300}>
        <Pie data={magBins} dataKey="value" nameKey="range" outerRadius={100} label>
          {magBins.map((_, i) => <Cell key={i} fill={["#0088FE","#00C49F","#FFBB28","#FF8042"][i]} />)}
        </Pie>
        <Tooltip />
      </PieChart>

      {/* 4. Sorting */}
      <BarChart width={400} height={300} data={top10}>
        <XAxis dataKey="place" hide /><YAxis /><Tooltip /><Bar dataKey="mag" fill="#ff7300" />
      </BarChart>

      {/* 5. Smoothing */}
      <LineChart width={400} height={300} data={smoothed}>
        <XAxis dataKey="time" hide /><YAxis /><Tooltip /><Line type="monotone" dataKey="avg" stroke="#8884d8" />
      </LineChart>

      {/* 6. Derived */}
      <AreaChart width={400} height={300} data={derived}>
        <XAxis dataKey="mag" /><YAxis /><Tooltip /><Area dataKey="energy" fill="#8884d8" stroke="#8884d8" />
      </AreaChart>

      {/* 7. Joined */}
      <BarChart width={400} height={300} data={joined}>
        <XAxis dataKey="region" /><YAxis /><Tooltip /><Bar dataKey="popDensity" fill="#00C49F" />
      </BarChart>

      {/* 8. Normalized */}
      <LineChart width={400} height={300} data={normalized}>
        <XAxis dataKey="id" hide /><YAxis /><Tooltip /><Line dataKey="norm" stroke="#ff0000" />
      </LineChart>

      {/* 9. Outliers */}
      <BarChart width={400} height={300} data={outliers}>
        <XAxis dataKey="place" hide /><YAxis /><Tooltip /><Bar dataKey="mag" fill="#d62728" />
      </BarChart>

      {/* 10. Live vs Historical */}
      <BarChart width={400} height={300} data={[{ name: "Live", count: live.length }, { name: "Historical", count: historical.length }]}>
        <XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="count" fill="#8884d8" />
      </BarChart>
    </div>
  );
}
