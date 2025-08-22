import {useState, useEffect, useMemo} from "react";
import axios from "axios";
import { CircularProgress } from "@mui/material";
import { PieChart, Pie, Cell, Label, ComposedChart, BarChart, Bar, LineChart, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Line } from "recharts";


const Charts = () => {

    const [isLoading, setLoading] = useState(false);
    const  [error, setError] = useState(null);
    const [chartData, setChartData] = useState([]);

useEffect(
   () => {
            const fetchData = async () => {
                try{
                    setLoading(true);
                    const res = await axios.get("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson");
                    setChartData(res.data.features);

                }
                catch(err){
                    setError(err)
                }
                finally{
                    setLoading(false);
                }

            }
            fetchData();


    }, []
);
const earthquakes = useMemo(
    () => {
        return chartData.map((earthquake)=> 
            ({
            id: earthquake.id,
            place: earthquake.properties.place,
            mag: earthquake.properties.mag,
            time: new Date(earthquake.properties.time).toLocaleTimeString(),
            coords: [
            earthquake.geometry.coordinates[1],
            earthquake.geometry.coordinates[0],
            ],
            })
        )

    },[chartData])

/* filtering*/
const filtered = earthquakes.filter((eq)=> eq.mag > 4 );

/*aggregate*/
const counts = earthquakes.reduce((acc, curr ) => {
    const region = curr.place.split(", ").pop();
    if(!acc[region]){
        acc[region] = {count:1, min: curr.mag, max: curr.mag}
    }
    acc[region].count =  acc[region].count +1 ;
    acc[region].min =  Math.min(acc[region].min, curr.mag);
    acc[region].max =  Math.max(acc[region].max, curr.mag);
    return acc;
}, {});

const aggregate = Object.entries(counts).map(([region, stats])=> ({
    region: region,
    count: stats.count,
    min: stats.min,
    max: stats.max,
}));

/*bins*/

const bins = {"<3":0, "3-5": 0, "5-7":0, ">7":0}

earthquakes.forEach((eq)=> {
    if(eq.mag<3)
        bins["<3"]++;
    else if(3>=eq.mag && eq.mag<5)
        bins["3-5"]++;
    else if(5>=eq.mag && eq.mag<7)
        bins["5-7"]++;
    else
        bins[">7"]++;
});

const binsData = Object.entries(bins).map(([range, count])=> ({
    range,
    count
}));

/*top 20*/

const top10 = [...earthquakes].sort((a,b)=> b.mag - a.mag).slice(0,10).map((eq)=>({place: eq.place.split(", ").pop(), mag: eq.mag}));


if(isLoading) return <CircularProgress />
    return (
        <div className="chartsGrid" >
            {/*Filtering*/}
            <LineChart width={1000} height={250} data={filtered}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="id" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="mag" stroke="#8884d8" />
            </LineChart>
            {/*aggreagte*/}
            <ComposedChart width={1000} height={500} data={aggregate}>
            <XAxis dataKey="region" label={{value:"Region", scaleToFit: true,position: "bottom"}} angle={-45} textAnchor="end" interval={0} height={100}/>
            <YAxis yAxisId="left" label ={{value:"Count",  angle: "-90", position: 'insideLeft'}}/>
            <YAxis yAxisId="right" label ={{value:"Magnitude", angle: "90"}} orientation="right"/>
            <Tooltip />
            <Bar yAxisId="left" dataKey="count" fill="#82ca9d">
                {/* <LabelList dataKey="max" position="top" offset={10} /> */}
                </Bar>
            <Line yAxisId="right" type="monotone" dataKey="min" stroke="#8884d8" />
            <Line yAxisId="right" type="monotone" dataKey="max" stroke="#ff7300" />
            <Legend  verticalAlign="top"/>
            </ComposedChart>

            {/* Binning  */}
            <div>
                <h3>Magnitude Distribution</h3>
                <PieChart width={500} height={250}>
                <Pie data={binsData} dataKey="count" nameKey="range"  outerRadius={100} fill="#8884d8" label>
                    {binsData.map((_, i) => <Cell key={i} fill={["#0088FE","#00C49F","#FFBB28","#FF8042"][i]} />)}
                </Pie>
                <Legend />
                </PieChart>
            </div>

            {/*top10*/}
            <BarChart width={500} height={250} data={top10} margin={{top: 20, right: 20, bottom: 20, left: 20}} >
            <XAxis dataKey="place" label={{value:"Top 10", position: "bottom" }}/><YAxis label={{value:"Magitude", angle:"-90",position: "insideLeft" }}/>
            <Tooltip />
            <Bar dataKey="mag" fill="#82ca9d" />
            </BarChart>
        </div>
    )
}



export default Charts;
