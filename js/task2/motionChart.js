// Motion Chart: GDP vs Life Expectancy with Population as bubble size
// API Focus: d3-timer, d3-transition, d3-interpolate, d3-scale
// Features: Logarithmic X-axis (GDP), linear Y-axis (Life Expectancy), sqrt radius (Population)

const width = 1200;
const height = 700;
const margin = { top: 40, right: 40, bottom: 60, left: 80 };

const svg = d3.select("#motionChart")
	.attr("viewBox", `0 0 ${width} ${height}`)
	.attr("preserveAspectRatio", "xMidYMid meet");

const chartGroup = svg.append("g")
	.attr("transform", `translate(${margin.left},${margin.top})`);

const chartWidth = width - margin.left - margin.right;
const chartHeight = height - margin.top - margin.bottom;

// Data structure
let allData = {};
let countries = [];
let years = [];
let currentYear = 1960;
let isPlaying = false;
let playInterval = null;

const colorScale = d3.scaleOrdinal()
	.range(d3.schemeCategory10);

// Scales
const xScale = d3.scaleLog()
	.range([0, chartWidth]);

const yScale = d3.scaleLinear()
	.range([chartHeight, 0]);

const radiusScale = d3.scaleSqrt()
	.range([3, 30]);

// Axes
const xAxis = d3.axisBottom(xScale)
	.tickFormat(d => `$${d3.format(",.0f")(d)}`);

const yAxis = d3.axisLeft(yScale);

// Grid lines
chartGroup.append("g")
	.attr("class", "grid-x")
	.attr("transform", `translate(0,${chartHeight})`)
	.call(d3.axisBottom(xScale)
		.tickSize(-chartHeight)
		.tickFormat("")
	)
	.classed("grid-line", true);

chartGroup.append("g")
	.attr("class", "grid-y")
	.call(d3.axisLeft(yScale)
		.tickSize(-chartWidth)
		.tickFormat("")
	)
	.classed("grid-line", true);

// X-axis
chartGroup.append("g")
	.attr("class", "axis x-axis")
	.attr("transform", `translate(0,${chartHeight})`)
	.call(xAxis)
	.append("text")
	.attr("class", "axis-label")
	.attr("x", chartWidth / 2)
	.attr("y", 45)
	.attr("text-anchor", "middle")
	.text("GDP per Capita (log scale, USD)");

// Y-axis
chartGroup.append("g")
	.attr("class", "axis y-axis")
	.call(yAxis)
	.append("text")
	.attr("class", "axis-label")
	.attr("transform", "rotate(-90)")
	.attr("y", -50)
	.attr("x", -chartHeight / 2)
	.attr("text-anchor", "middle")
	.text("Life Expectancy (years)");

// Bubble group
const bubbleGroup = chartGroup.append("g").attr("class", "bubbles");

// Tooltip
const tooltip = d3.select("body").append("div")
	.attr("class", "tooltip")
	.style("opacity", 0);

// Load motion chart data
Promise.all([
	d3.csv("data/gdp_pcap.csv"),
	d3.csv("data/life_expactency.csv"),
	d3.csv("data/population.csv")
]).then(([gdpData, lifeExpData, popData]) => {
	// Parse data
	const gdpByCountry = {};
	const lifeExpByCountry = {};
	const popByCountry = {};
	const countryNames = {};

	gdpData.forEach(d => {
		gdpByCountry[d.geo] = d;
		countryNames[d.geo] = d.name;
	});

	lifeExpData.forEach(d => {
		lifeExpByCountry[d.geo] = d;
	});

	popData.forEach(d => {
		popByCountry[d.geo] = d;
	});

	// Get years available in data
	years = Object.keys(gdpData[0])
		.filter(k => k !== "geo" && k !== "name" && !isNaN(k))
		.map(Number)
		.sort((a, b) => a - b)
		.filter(y => y >= 1960 && y <= 2019);

	// Extract countries with data
	countries = gdpData.map(d => d.geo);

	// Build data structure: year -> country -> { gdp, lifeExp, pop }
	years.forEach(year => {
		allData[year] = {};
		countries.forEach(geo => {
			const gdp = +gdpByCountry[geo][year];
			const lifeExp = +lifeExpByCountry[geo][year];
			const pop = +popByCountry[geo][year];

			if (gdp && gdp > 0 && lifeExp && lifeExp > 0 && pop && pop > 0) {
				allData[year][geo] = {
					country: geo,
					name: countryNames[geo],
					gdp: gdp,
					lifeExp: lifeExp,
					population: pop
				};
			}
		});
	});

	// Set up color scale with countries present in 2019
	const countries2019 = Object.keys(allData[2019]);
	colorScale.domain(countries2019);

	// Initialize scales with 1960 data
	const data1960 = Object.values(allData[1960]);
	const gdpExtent = d3.extent(data1960, d => d.gdp);
	const lifeExpExtent = d3.extent(data1960, d => d.lifeExp);
	const popExtent = d3.extent(data1960, d => d.population);

	xScale.domain([gdpExtent[0] * 0.5, gdpExtent[1] * 2]);
	yScale.domain([lifeExpExtent[0] - 5, lifeExpExtent[1] + 5]);
	radiusScale.domain([0, popExtent[1]]);

	// Update controls
	d3.select("#yearSlider").attr("max", years[years.length - 1]);
	d3.select("#yearDisplay").text(years[0]);

	// Create legend
	createLegend(countries2019);

	// Initial render
	updateChart(currentYear);

	// Event listeners
	d3.select("#playPauseBtn").on("click", togglePlay);
	d3.select("#yearSlider").on("input", function() {
		currentYear = +this.value;
		d3.select("#yearDisplay").text(currentYear);
		updateChart(currentYear);
		if (typeof updateChoroplethMap !== 'undefined') {
			updateChoroplethMap(currentYear);
		}
		if (typeof initializeSunburst !== 'undefined') {
			initializeSunburst();
		}
		if (isPlaying) {
			togglePlay();
		}
		});

}).catch(err => console.error("Error loading data:", err));

function updateChart(year) {
	if (!allData[year]) return;

	const data = Object.values(allData[year]);

	// Update choropleth map
	if (typeof updateChoroplethMap !== 'undefined') {
		updateChoroplethMap(year);
	}

	// Join
	const bubbles = bubbleGroup.selectAll(".bubble")
		.data(data, d => d.country);

	// Enter
	bubbles.enter()
		.append("circle")
		.attr("class", "bubble")
		.attr("cx", d => xScale(d.gdp))
		.attr("cy", d => yScale(d.lifeExp))
		.attr("r", d => radiusScale(d.population))
		.attr("fill", d => colorScale(d.country))
		.on("mouseover", (event, d) => {
			tooltip.transition().duration(200).style("opacity", 1);
			tooltip.html(`<strong>${d.name}</strong><br/>GDP: $${d.gdp.toLocaleString(undefined, {maximumFractionDigits: 0})}<br/>Life Expectancy: ${d.lifeExp.toFixed(1)} years<br/>Population: ${d.population.toLocaleString()}`)
				.style("left", (event.pageX + 10) + "px")
				.style("top", (event.pageY - 28) + "px");
		})
		.on("mouseout", () => {
			tooltip.transition().duration(200).style("opacity", 0);
		})
		.merge(bubbles)
		.transition()
		.duration(500)
		.attr("cx", d => xScale(d.gdp))
		.attr("cy", d => yScale(d.lifeExp))
		.attr("r", d => radiusScale(d.population));

	// Exit
	bubbles.exit().remove();
}

function togglePlay() {
	isPlaying = !isPlaying;
	const btn = d3.select("#playPauseBtn");

	if (isPlaying) {
		btn.text("⏸ Pause");
		playInterval = d3.interval(() => {
			const currentIndex = years.indexOf(currentYear);
			if (currentIndex < years.length - 1) {
				currentYear = years[currentIndex + 1];
				d3.select("#yearSlider").property("value", currentYear);
				d3.select("#yearDisplay").text(currentYear);
				updateChart(currentYear);
				if (typeof initializeSunburst !== 'undefined') {
					initializeSunburst();
				}
			} else {
				// Loop back to start
				currentYear = years[0];
				d3.select("#yearSlider").property("value", currentYear);
				d3.select("#yearDisplay").text(currentYear);
				updateChart(currentYear);
				if (typeof initializeSunburst !== 'undefined') {
					initializeSunburst();
				}
			}
		}, 800); // 800ms per year
	} else {
		btn.text("▶ Play");
		if (playInterval) {
			playInterval.stop();
		}
	}
}

function createLegend(countryList) {
	const legend = d3.select("#legend");
	legend.html("<h3>Countries</h3>");

	const items = legend.selectAll(".legend-item")
		.data(countryList.slice(0, 50)) // Limit to first 50 countries to avoid overcrowding
		.join("div")
		.attr("class", "legend-item");

	items.append("div")
		.attr("class", "legend-color")
		.style("background", d => colorScale(d));

	items.append("span")
		.attr("class", "legend-label")
		.text(d => {
			const name = Object.values(allData[years[0]]).find(c => c.country === d)?.name || d;
			return name.length > 15 ? name.substring(0, 12) + "..." : name;
		});
}
    