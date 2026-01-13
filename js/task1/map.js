// D3 Semantic Zooming World Map for Power Plants
// API Focus: d3-geo, d3-zoom, d3-fetch
// Challenge: ~35,000 power plants rendered efficiently with semantic zooming

const width = 1200;
const height = 700;
const svg = d3.select("#map");

// D3 Projection: Natural Earth 1
const projection = d3.geoNaturalEarth1()
	.scale(220)
	.translate([width / 2, height / 2]);
const path = d3.geoPath().projection(projection);

const g = svg.append("g");
const countryLayer = g.append("g").attr("class", "countries");
const circleLayer = g.append("g").attr("class", "circles");

let countryFeatures = [];
let plantData = [];
let countryCapacities = {};
let countryCentroids = {};
let currentMode = "country"; // Track current zoom mode
let filteredFuelType = null; // Track selected fuel type filter

// Initialize global year range filter if not already set
if (!window.filteredYearRange) {
	window.filteredYearRange = null;
}

const ZOOM_THRESHOLD = 3.5;

// Load data using d3-fetch (d3.json and d3.csv)
Promise.all([
	d3.json("data/world.geojson"),
	d3.csv("data/global_power_plant_database.csv", d => {
		const year = d.commissioning_year ? +d.commissioning_year : null;
		return {
			country: d.country,
			country_long: d.country_long,
			name: d.name,
			capacity_mw: +d.capacity_mw,
			latitude: +d.latitude,
			longitude: +d.longitude,
			primary_fuel: d.primary_fuel,
			commissioning_year: isNaN(year) ? null : year
		};
	})
]).then(([world, plants]) => {
	countryFeatures = world.features;
	// Filter valid plants to optimize rendering
	plantData = plants.filter(d => !isNaN(d.latitude) && !isNaN(d.longitude) && d.capacity_mw > 0);
	window.plantData = plantData; // Make globally accessible for cluster.js
	
	console.log("Loaded", plantData.length, "valid plants with coordinates and capacity");
	console.log("Sample plant:", plantData[0]);
	
	// Log sample plants with year info
	console.log("Sample plants with years:");
	for (let i = 0; i < Math.min(5, plantData.length); i++) {
		const p = plantData[i];
		console.log(`  Plant ${i}: ${p.name}, Year: ${p.commissioning_year}, Fuel: ${p.primary_fuel}`);
	}
	
	// Draw map immediately
	drawMap();
	
	// Render country circles with delay to avoid blocking UI
	setTimeout(() => {
		console.log("[MAP] Drawing initial circles...");
		computeCountryCapacities();
		const initialCount = Object.entries(countryCapacities).filter(([code, cap]) => cap > 0).length;
		console.log("[MAP] Countries with capacity:", initialCount);
		drawCircles("country");
		const drawnCount = circleLayer.selectAll("circle").size();
		console.log("[MAP] Initial circles drawn:", drawnCount);
		
		// Attach zoom behavior after initial render
		setTimeout(() => {
			svg.call(zoom);
		}, 100);
	}, 50);
}).catch(err => {
	console.error("Data loading failed:", err);
});

function computeCountryCapacities() {
	countryCapacities = {};
	countryCentroids = {};
	countryFeatures.forEach(f => {
		const code = f.properties["ISO_A3"] || f.properties["ISO3166-1-Alpha-3"] || f.id;
		if (code) {
			countryCapacities[code] = 0;
			countryCentroids[code] = path.centroid(f);
		}
	});
	
	// Filter plants based on selected fuel type and year range
	let plantsToCount = plantData;
	
	if (filteredFuelType) {
		plantsToCount = plantsToCount.filter(d => d.primary_fuel === filteredFuelType);
	}
	
	if (window.filteredYearRange && window.filteredYearRange[0] !== null && window.filteredYearRange[1] !== null) {
		const [minYear, maxYear] = window.filteredYearRange;
		plantsToCount = plantsToCount.filter(d => {
			const year = d.commissioning_year;
			// Include plants that match the year range OR have no year data
			const hasValidYear = year && year >= minYear && year <= maxYear;
			const hasNoYear = !year;
			return hasValidYear || hasNoYear;
		});
	}
	
	plantsToCount.forEach(d => {
		if (countryCapacities[d.country] !== undefined) {
			countryCapacities[d.country] += d.capacity_mw;
		}
	});
}

function drawMap() {
	countryLayer.selectAll("path")
		.data(countryFeatures)
		.join("path")
		.attr("d", path)
		.attr("fill", "#e0e0e0")
		.attr("stroke", "#888")
		.attr("stroke-width", 0.5);
}

function drawCircles(mode, transform) {
	console.log("[MAP] drawCircles called with mode:", mode);
	
	if (mode === "country") {
		// ZOOM OUT VIEW: Show summarized circles per country
		// Size = Total Capacity of that country
		const data = Object.entries(countryCapacities)
			.filter(([code, cap]) => cap > 0 && countryCentroids[code]);
		
		console.log("[MAP] Country mode - found", data.length, "countries with capacity");
		
		if (data.length === 0) {
			console.log("[MAP] No countries with capacity, removing circles");
			circleLayer.selectAll("circle").remove();
			return;
		}
		
		const size = d3.scaleSqrt()
			.domain([0, d3.max(data, d => d[1])])
			.range([3, 40]);
		
		circleLayer.selectAll("circle")
			.data(data, d => d[0]) // Key by country code
			.join(
				enter => enter.append("circle")
					.attr("cx", d => countryCentroids[d[0]][0])
					.attr("cy", d => countryCentroids[d[0]][1])
					.attr("r", d => size(d[1]))
					.attr("fill", d => {
						if (filteredFuelType && window.fuelColorScale) {
							const color = window.fuelColorScale(filteredFuelType);
							return d3.color(color).copy({opacity: 0.6});
						}
						return "rgba(30, 144, 255, 0.6)";
					})
					.attr("stroke", d => {
						if (filteredFuelType && window.fuelColorScale) {
							return window.fuelColorScale(filteredFuelType);
						}
						return "#1e90ff";
					})
					.attr("stroke-width", 2)
					.append("title")
					.text(d => `${d[0]}\nTotal Capacity: ${d[1].toLocaleString()} MW`),
				update => update
					.attr("cx", d => countryCentroids[d[0]][0])
					.attr("cy", d => countryCentroids[d[0]][1])
					.attr("r", d => size(d[1]))
					.attr("fill", d => {
						if (filteredFuelType && window.fuelColorScale) {
							const color = window.fuelColorScale(filteredFuelType);
							return d3.color(color).copy({opacity: 0.6});
						}
						return "rgba(30, 144, 255, 0.6)";
					})
					.attr("stroke", d => {
						if (filteredFuelType && window.fuelColorScale) {
							return window.fuelColorScale(filteredFuelType);
						}
						return "#1e90ff";
					}),
				exit => exit.remove()
			);
		
		console.log("[MAP] Country circles updated, count:", circleLayer.selectAll("circle").size());
		currentMode = "country";
	} else if (mode === "plant") {
		// ZOOM IN VIEW: Show individual circles per power plant
		// One circle per plant at exact coordinates
		let plantsToShow = plantData;
		
		if (filteredFuelType) {
			plantsToShow = plantsToShow.filter(d => d.primary_fuel === filteredFuelType);
		}
		
		if (window.filteredYearRange && window.filteredYearRange[0] !== null && window.filteredYearRange[1] !== null) {
			const [minYear, maxYear] = window.filteredYearRange;
			plantsToShow = plantsToShow.filter(d => {
				const year = d.commissioning_year;
				// Include plants that match the year range OR have no year data
				const hasValidYear = year && year >= minYear && year <= maxYear;
				const hasNoYear = !year;
				return hasValidYear || hasNoYear;
			});
		}
		
		console.log("[MAP] Plant mode - found", plantsToShow.length, "plants to show");
		
		if (plantsToShow.length === 0) {
			console.log("[MAP] No plants to show, removing circles");
			circleLayer.selectAll("circle").remove();
			currentMode = "plant";
			return;
		}
		
		const size = d3.scaleSqrt()
			.domain([0, d3.max(plantsToShow, d => d.capacity_mw)])
			.range([1, 8]);
		
		circleLayer.selectAll("circle")
			.data(plantsToShow, (d, i) => i) // Key by index
			.join(
				enter => enter.append("circle")
					.attr("cx", d => projection([d.longitude, d.latitude])[0])
					.attr("cy", d => projection([d.longitude, d.latitude])[1])
					.attr("r", d => size(d.capacity_mw))
					.attr("fill", d => {
						if (filteredFuelType && window.fuelColorScale) {
							const color = window.fuelColorScale(filteredFuelType);
							return d3.color(color).copy({opacity: 0.6});
						}
						return "rgba(255, 140, 0, 0.6)";
					})
					.attr("stroke", d => {
						if (filteredFuelType && window.fuelColorScale) {
							return window.fuelColorScale(filteredFuelType);
						}
						return "#ff8c00";
					})
					.attr("stroke-width", 0.5)
					.append("title")
					.text(d => `${d.name}\n${d.country_long}\nFuel: ${d.primary_fuel}\nCapacity: ${d.capacity_mw} MW`),
				update => update
					.attr("cx", d => projection([d.longitude, d.latitude])[0])
					.attr("cy", d => projection([d.longitude, d.latitude])[1])
					.attr("r", d => size(d.capacity_mw))
					.attr("fill", d => {
						if (filteredFuelType && window.fuelColorScale) {
							const color = window.fuelColorScale(filteredFuelType);
							return d3.color(color).copy({opacity: 0.6});
						}
						return "rgba(255, 140, 0, 0.6)";
					})
					.attr("stroke", d => {
						if (filteredFuelType && window.fuelColorScale) {
							return window.fuelColorScale(filteredFuelType);
						}
						return "#ff8c00";
					}),
				exit => exit.remove()
			);
		
		console.log("[MAP] Plant circles updated, count:", circleLayer.selectAll("circle").size());
		currentMode = "plant";
	}
	
	if (transform) {
		g.attr("transform", transform);
	}
}

// Global function to update map filter
window.updateMapFilter = function(fuelType, yearRange) {
	console.log("[MAP] updateMapFilter - fuelType:", fuelType, "yearRange:", yearRange);
	filteredFuelType = fuelType;
	window.filteredYearRange = yearRange;
	computeCountryCapacities();
	const capacity = Object.values(countryCapacities).reduce((a,b) => a+b, 0);
	console.log("[MAP] Total capacity after filter:", capacity, "MW, mode:", currentMode);
	
	// Clear old circles to force complete rebind
	const oldCount = circleLayer.selectAll("circle").size();
	circleLayer.selectAll("circle").remove();
	console.log("[MAP] Removed", oldCount, "circles");
	
	drawCircles(currentMode);
	const newCount = circleLayer.selectAll("circle").size();
	console.log("[MAP] Created", newCount, "new circles");
};

// D3 Zoom Behavior: Enables semantic zooming with smooth transitions
const zoom = d3.zoom()
	.scaleExtent([1, 8])
	.on("zoom", (event) => {
		g.attr("transform", event.transform);
		
		// Semantic Zoom Logic:
		// Below threshold (zoomed out): Show country-level summary
		// Above threshold (zoomed in): Show individual plant locations
		const currentScale = event.transform.k;
		if (currentScale < ZOOM_THRESHOLD) {
			if (currentMode !== "country") {
				drawCircles("country", event.transform);
			}
		} else {
			if (currentMode !== "plant") {
				drawCircles("plant", event.transform);
			}
		}
	});
