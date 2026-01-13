// Brushable Timeline with Stacked Area Chart
// API Focus: d3-brush, d3-shape, d3-axis
// Shows capacity added per year with brush selection for linked filtering

const timelineWidth = 1200;
const timelineHeight = 150;
const timelinePadding = { top: 10, right: 20, bottom: 30, left: 60 };
const timelineSvg = d3.select("#timeline");
const timelineG = timelineSvg.append("g")
	.attr("transform", `translate(${timelinePadding.left},${timelinePadding.top})`);

let timelineData = [];
let yearRange = [null, null]; // [minYear, maxYear] of brush selection
let allYears = [];

// Wait for plant data to load, then process timeline
setTimeout(() => {
	initializeTimeline();
}, 500);

function initializeTimeline() {
	if (!window.plantData || window.plantData.length === 0) {
		setTimeout(initializeTimeline, 100);
		return;
	}

	// Extract commissioning year from each plant
	// Group by year and sum capacity by fuel type
	const yearFuelMap = {};
	const validYears = [];

	window.plantData.forEach(d => {
		// Use commissioning_year if available, otherwise estimate from data
		let year = d.commissioning_year;
		
		// Skip if no year or year is invalid
		if (!year || isNaN(year) || year < 1800 || year > 2025) {
			return;
		}

		validYears.push(year);
		year = Math.floor(year); // Ensure year is integer

		if (!yearFuelMap[year]) {
			yearFuelMap[year] = {};
		}

		const fuel = d.primary_fuel || "Unknown";
		if (!yearFuelMap[year][fuel]) {
			yearFuelMap[year][fuel] = 0;
		}
		yearFuelMap[year][fuel] += d.capacity_mw;
	});

	if (validYears.length === 0) {
		console.warn("No valid commissioning years found in data");
		return;
	}

	// Get min and max years
	const minYear = Math.floor(d3.min(validYears));
	const maxYear = Math.ceil(d3.max(validYears));
	allYears = d3.range(minYear, maxYear + 1);

	// Extract all unique fuel types across all years
	const allFuels = new Set();
	Object.values(yearFuelMap).forEach(yearData => {
		Object.keys(yearData).forEach(fuel => allFuels.add(fuel));
	});
	const fuels = Array.from(allFuels).sort();

	// Create stacked data structure
	timelineData = allYears.map(year => {
		const entry = { year };
		fuels.forEach(fuel => {
			entry[fuel] = yearFuelMap[year] ? (yearFuelMap[year][fuel] || 0) : 0;
		});
		return entry;
	});

	// Use same color scale as cluster (or create new one)
	let colorScale;
	if (window.fuelColorScale) {
		colorScale = window.fuelColorScale;
	} else {
		colorScale = d3.scaleOrdinal()
			.domain(fuels)
			.range(d3.schemeCategory10);
	}

	// Stack the data
	const stack = d3.stack().keys(fuels);
	const stackedData = stack(timelineData);

	// Set up scales
	const xScale = d3.scaleLinear()
		.domain([minYear, maxYear])
		.range([0, timelineWidth - timelinePadding.left - timelinePadding.right]);

	const yScale = d3.scaleLinear()
		.domain([0, d3.max(timelineData, d => fuels.reduce((sum, f) => sum + (d[f] || 0), 0))])
		.range([timelineHeight - timelinePadding.top - timelinePadding.bottom, 0]);

	// Area generator
	const area = d3.area()
		.x(d => xScale(d.data.year))
		.y0(d => yScale(d[0]))
		.y1(d => yScale(d[1]));

	// Draw stacked areas
	timelineG.selectAll(".area")
		.data(stackedData, d => d.key)
		.join(
			enter => enter.append("path")
				.attr("class", "area")
				.attr("d", area)
				.attr("fill", d => {
					if (window.fuelColorScale) {
						return window.fuelColorScale(d.key);
					}
					return colorScale(d.key);
				})
				.attr("opacity", 0.7)
				.append("title")
				.text(d => d.key),
			update => update,
			exit => exit.remove()
		);

	// Add X axis (years)
	const xAxis = d3.axisBottom(xScale)
		.tickFormat(d3.format("d"))
		.tickSize(4);

	timelineG.append("g")
		.attr("class", "axis x-axis")
		.attr("transform", `translate(0,${timelineHeight - timelinePadding.top - timelinePadding.bottom})`)
		.call(xAxis)
		.append("text")
		.attr("x", (timelineWidth - timelinePadding.left - timelinePadding.right) / 2)
		.attr("y", 25)
		.attr("fill", "#333")
		.attr("text-anchor", "middle")
		.attr("font-size", "12px")
		.text("Commission Year");

	// Add Y axis (capacity)
	const yAxis = d3.axisLeft(yScale)
		.tickSize(4)
		.tickFormat(d => `${d / 1000}K`);

	timelineG.append("g")
		.attr("class", "axis y-axis")
		.call(yAxis)
		.append("text")
		.attr("transform", "rotate(-90)")
		.attr("y", 0 - 45)
		.attr("x", 0 - (timelineHeight - timelinePadding.top - timelinePadding.bottom) / 2)
		.attr("dy", "1em")
		.attr("fill", "#333")
		.attr("text-anchor", "middle")
		.attr("font-size", "12px")
		.text("Capacity (MW)");

	// Create brush
	const brush = d3.brush()
		.extent([[0, 0], [timelineWidth - timelinePadding.left - timelinePadding.right, timelineHeight - timelinePadding.top - timelinePadding.bottom]])
		.on("brush", brushed)
		.on("end", brushEnded);

	// Add brush group
	timelineG.append("g")
		.attr("class", "brush")
		.call(brush);

	// Style brush elements
	timelineG.selectAll(".brush .overlay")
		.style("cursor", "crosshair");

	timelineG.selectAll(".brush .selection")
		.attr("fill", "#1e90ff")
		.attr("opacity", 0.2)
		.attr("stroke", "#1e90ff")
		.attr("stroke-width", 1.5);

	timelineG.selectAll(".brush .handle")
		.attr("fill", "#1e90ff")
		.attr("stroke", "#0056b3")
		.attr("stroke-width", 1.5);

	function brushed(event) {
    if (!event.selection) {
        // Brush cleared → reset
        yearRange = [minYear, maxYear];
		 console.log("[TIMELINE] Brush cleared → full range:", yearRange);
        if (window.updateMapFilter) window.updateMapFilter(null, yearRange);
        if (window.updateYearFilter) window.updateYearFilter(yearRange);
        return;
    }

    const [x0, x1] = event.selection;
    const year0 = Math.round(xScale.invert(x0));
    const year1 = Math.round(xScale.invert(x1));
    yearRange = [year0, year1];

    console.log(`Brush selected years: ${year0} → ${year1}`);

    // Filter plants robustly
    const filteredPlants = window.plantData.filter(d => {
        const year = +d.commissioning_year; // Convert to number
        if (isNaN(year)) return false;
        return year >= year0 && year <= year1;
    });

    console.log("Filtered plants count:", filteredPlants.length);

    // Optionally log the primary fuels to check
    const fuels = filteredPlants.map(d => d.primary_fuel || "Unknown");
    console.log("Primary fuels in selection:", fuels);

    // Update the map or cluster filters with the filtered plants
    if (window.updateMapFilter) window.updateMapFilter(null, yearRange);
	
    if (window.updateYearFilter) window.updateYearFilter(yearRange);
}


	function brushEnded(event) {
    if (!event.selection) {
        // Reset back to full valid range
        yearRange = [minYear, maxYear];

        console.log("[TIMELINE] Brush cleared → reset to full range:", yearRange);

        if (window.updateMapFilter) window.updateMapFilter(null, yearRange);
        if (window.updateYearFilter) window.updateYearFilter(yearRange);
    }
}


	
}

