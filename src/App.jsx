import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import {
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  CircularProgress,
  TextField,
} from "@mui/material";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, CircleMarker, Popup, useMapEvents } from "react-leaflet";
import { LineChart, XAxis, YAxis, Tooltip, Line, CartesianGrid } from "recharts";
import { distance } from "@turf/turf";
import isEqual from "lodash/isEqual";


function App() {
 const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
 const [error, setError] = useState(null);
  const [zoom, setZoom] = useState(2); // track zoom level

  const [minMag, setMinMag]  = useState(0);
  const [maxMag, setMaxMag]  = useState(10);
  const [radius, setRadius]  = useState(0);
  const [center, setCenter]  = useState([20,0]);



useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await axios.get(
        "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"
      );
      const newFeatures = res.data.features;
      setData(newFeatures);

    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  fetchData();
  // const interval = setInterval(fetchData, 5000);
  // return () => clearInterval(interval);
}, []);




  // ✅ Memoize processed earthquakes (no recalculation on re-render)
  const earthquakes = useMemo(
    () =>
      data.map((earthquake) => ({
        id: earthquake.id,
        place: earthquake.properties.place,
        mag: earthquake.properties.mag,
        time: new Date(earthquake.properties.time).toLocaleTimeString(),
        coords: [
          earthquake.geometry.coordinates[1],
          earthquake.geometry.coordinates[0],
        ],
      })),
    [data]
  );




  // ✅ Filter markers based on zoom level (reduce clutter & boost perf)
  const filteredEarthquakes = useMemo(() => {
    //filter by magnittute
    let result = earthquakes;
    result = result.filter((eq)=> eq.mag >=minMag && eq.mag <=maxMag);

    if(radius>0){
      result = result.filter(eq => {
        const d = distance(center, eq.coords, {units: "miles"})
        return d<= radius;
      });
    }

    if(zoom < 3){
      return [...result]
      .sort((a,b) => b.mag - a.mag)
      .slice(0,20);
    }
    return result;

  },[zoom, center, earthquakes]);


  const DisplayMap = React.memo(() => {
    return (<MapContainer center={[20, 0]} zoom={zoom} style={{ height: 400 }}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <ZoomTracker />
                <LocationSelection />
                {filteredEarthquakes.map((eq) => (
                  <CircleMarker
                    key={eq.id}
                    center={eq.coords}
                    radius={Math.max(eq.mag * 2, 2)} // Scale marker by magnitude
                    pathOptions={{
                      color: eq.mag > 5 ? "red" : "orange",
                      fillColor: eq.mag > 5 ? "red" : "yellow",
                      fillOpacity: 0.6,
                    }}
                  >
                    <Popup>
                      <strong>{eq.place}</strong>
                      <br />
                      Magnitude: {eq.mag}
                    </Popup>
                  </CircleMarker>
                ))}
              </MapContainer>)
  })

  // Small component to update zoom state on map changes
  function ZoomTracker() {
    useMapEvents({
      zoomend: (e) => {
        setZoom(e.target.getZoom());
      },
    });
    return null;
  }

  function LocationSelection(){
    useMapEvents({
      click: (e) => {
        setCenter([e.latlng.lat, e.latlng.lng])
      }
    });
    return center ? (
    <Marker position={center}>
      <Popup>Selected center</Popup>
    </Marker>
  ) : null;
  }

  const chartData = filteredEarthquakes.map((eq) => ({
    time: eq.time,
    mag: eq.mag,
  }));

  if (loading) return <CircularProgress />;
  if (error) return <Typography color="error">{error.message}</Typography>;
  if (!data) return null;

  return (
    <Container maxWidth="xl" sx={{ mt: 4 }}>
            <Grid container spacing={3}>
        {/* 🌍 Earthquake Map */}
        <Grid item xs={12} md={6}>
          <Card sx={{ mb: 2, p: 2, display: "flex", gap: 2 }}>
            <Grid  >
              <TextField
                label="Minimum Magnitude"
                type="number"
                value={minMag}
                onChange={(e) => setMinMag(Number(e.target.value))}
              />
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField
                label="Maximum Magnitude"
                type="number"
                value={maxMag}
                onChange={(e) => setMaxMag(Number(e.target.value))}
              />
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField
                label="Radius (miles)"
                type="number"
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
              />
            </Grid>
          </Card>
          <Card sx={{ height: 400 }}>
            <CardContent>
              <Typography variant="h6">Earthquake Map</Typography>
              <DisplayMap />
            </CardContent>
          </Card>
        </Grid>

        {/* 📈 Earthquake Magnitude Chart */}
        <Grid size = {{ xs:12, md: 6 }}>
          <Card
            sx={{
              height: 400,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <LineChart
              width={730}
              height={250}
              data={chartData}
              margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="mag" stroke="#8884d8" />
            </LineChart>
          </Card>
        </Grid>

        {/* 📊 Summary */}
        <Grid size = {{ xs:12}}>
          <Card>
            <CardContent>
              <Typography variant="h6">Summary</Typography>
              <Typography>Earthquakes: {earthquakes.length}</Typography>
              <Typography>
                Strongest:{" "}
                {earthquakes.reduce(
                  (acc, curr) => Math.max(acc, curr.mag),
                  0
                )}
              </Typography>
              <Typography>
                Currently visible: {filteredEarthquakes.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
}

export default App;
