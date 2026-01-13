// Force-Directed Fuel Type Clustering
// API Focus: d3-force, d3-scale
// Each node is a fuel type, sized by total capacity

const clusterWidth = 400;
const clusterHeight = 700;
const clusterSvg = d3.select("#cluster");

const clusterG = clusterSvg.append("g");
let fuelNodes = [];
let fuelSimulation = null;
let selectedFuel = null;
let colorScale = null; // Shared color scale for map/cluster consistency

// Use window object for filteredYearRange to avoid duplication with map.js
if (!window.filteredYearRange) {
	window.filteredYearRange = null;
}

// Wait for main data to load, then extract fuel types
setTimeout(() => {
	initializeFuelClustering();
}, 500);

function initializeFuelClustering() {
	if (!window.plantData || window.plantData.length === 0) {
		setTimeout(initializeFuelClustering, 100);
		return;
	}
	
	console.log("[CLUSTER] Initializing - Total plants available:", window.plantData.length, "Year filter:", window.filteredYearRange);
	
	// Extract unique fuel types and calculate total capacity
	const fuelMap = {};
	let plantsToProcess = window.plantData;
	
	// Filter by year range if set
	if (window.filteredYearRange && window.filteredYearRange[0] !== null && window.filteredYearRange[1] !== null) {
		const [minYear, maxYear] = window.filteredYearRange;
		console.log("[CLUSTER] Filtering by years:", minYear, "to", maxYear);
		
		const beforeFilter = plantsToProcess.length;
		plantsToProcess = plantsToProcess.filter(d => {
			const year = d.commissioning_year;
			// Include plants that match the year range OR have no year data
			const hasValidYear = year && year >= minYear && year <= maxYear;
			const hasNoYear = !year;
			return hasValidYear || hasNoYear;
		});
		
		console.log("[CLUSTER] Plants before filter:", beforeFilter, "after filter:", plantsToProcess.length);
	} else {
		console.log("[CLUSTER] No year filter set, using all", plantsToProcess.length, "plants");
	}
	
	plantsToProcess.forEach(d => {
		if (d.primary_fuel) {
			if (!fuelMap[d.primary_fuel]) {
				fuelMap[d.primary_fuel] = { type: d.primary_fuel, capacity: 0, count: 0 };
			}
			fuelMap[d.primary_fuel].capacity += d.capacity_mw;
			fuelMap[d.primary_fuel].count += 1;
		}
	});
	
	fuelNodes = Object.values(fuelMap).sort((a, b) => b.capacity - a.capacity);
	console.log("[CLUSTER] Found", fuelNodes.length, "fuel types:", fuelNodes.map(d => d.type).join(", "));
	
	// Create shared color scale for map/cluster consistency
	colorScale = d3.scaleOrdinal()
		.domain(fuelNodes.map(d => d.type))
		.range(d3.schemeCategory10);
	
	// Expose globally so map.js can use it
	window.fuelColorScale = colorScale;
	
	// Set initial positions randomly within bounds
	fuelNodes.forEach(d => {
		const r = getNodeRadius(d.capacity);
		d.x = clusterWidth / 2 + (Math.random() - 0.5) * (clusterWidth - 4 * r);
		d.y = clusterHeight / 2 + (Math.random() - 0.5) * (clusterHeight - 4 * r);
	});
	
	// Create force simulation with proper constraints
	const maxRadius = d3.max(fuelNodes, d => getNodeRadius(d.capacity));
	
	fuelSimulation = d3.forceSimulation(fuelNodes)
		.force("charge", d3.forceManyBody().strength(-100))
		.force("collide", d3.forceCollide().radius(d => getNodeRadius(d.capacity) + 5))
		.force("center", d3.forceCenter(clusterWidth / 2, clusterHeight / 2).strength(0.1))
		.force("x", d3.forceX(clusterWidth / 2).strength(0.05))
		.force("y", d3.forceY(clusterHeight / 2).strength(0.05))
		.on("tick", updateClusterPositions)
		.alphaDecay(0.02);
	
	drawFuelNodes();
}

function getNodeRadius(capacity) {
	if (!fuelNodes || fuelNodes.length === 0) {
		return 20; // Default radius if no data
	}
	const maxCapacity = d3.max(fuelNodes, d => d.capacity);
	if (!maxCapacity || maxCapacity === 0) {
		return 20;
	}
	const radiusScale = d3.scaleSqrt()
		.domain([0, maxCapacity])
		.range([20, 70]);
	return radiusScale(capacity);
}

function drawFuelNodes() {
	console.log("[CLUSTER] drawFuelNodes called - fuelNodes count:", fuelNodes.length);
	
	if (!fuelNodes || fuelNodes.length === 0) {
		console.log("[CLUSTER] No fuel nodes to draw, clearing cluster");
		clusterG.selectAll(".fuel-node").remove();
		clusterG.selectAll(".fuel-label").remove();
		return;
	}
	
	const nodes = clusterG.selectAll(".fuel-node")
		.data(fuelNodes, d => d.type)
		.join(
			enter => enter.append("circle")
				.attr("class", "fuel-node")
				.attr("r", d => getNodeRadius(d.capacity))
				.attr("fill", d => colorScale(d.type))
				.attr("stroke", "#333")
				.attr("stroke-width", 2)
				.style("cursor", "pointer")
				.on("click", (event, d) => onFuelNodeClick(d))
				.on("mouseenter", (event, d) => {
					d3.select(event.target).attr("stroke-width", 3);
					d3.select("#info").text(`${d.type}: ${d.count} plants, ${d.capacity.toLocaleString()} MW`);
				})
				.on("mouseleave", (event, d) => {
					if (selectedFuel !== d.type) {
						d3.select(event.target).attr("stroke-width", 2);
					}
				})
				.call(d3.drag()
					.on("start", dragstarted)
					.on("drag", dragged)
					.on("end", dragended)),
			update => update,
			exit => exit.remove()
		);
	
	console.log("[CLUSTER] Created/updated", nodes.size(), "circles");
	
	// Add labels
	clusterG.selectAll(".fuel-label")
		.data(fuelNodes, d => d.type)
		.join(
			enter => enter.append("text")
				.attr("class", "fuel-label")
				.attr("dy", "0.3em")
				.text(d => d.type.substring(0, 8)), // Truncate long names
			update => update,
			exit => exit.remove()
		);
}

function updateClusterPositions() {
	const padding = 5;
	
	clusterG.selectAll(".fuel-node")
		.attr("cx", d => {
			const r = getNodeRadius(d.capacity);
			d.x = Math.max(r + padding, Math.min(clusterWidth - r - padding, d.x));
			return d.x;
		})
		.attr("cy", d => {
			const r = getNodeRadius(d.capacity);
			d.y = Math.max(r + padding, Math.min(clusterHeight - r - padding, d.y));
			return d.y;
		});
	
	clusterG.selectAll(".fuel-label")
		.attr("x", d => d.x)
		.attr("y", d => d.y);
}

function onFuelNodeClick(d) {
	// Toggle selection
	if (selectedFuel === d.type) {
		selectedFuel = null;
		window.updateMapFilter(null, window.filteredYearRange);
		clusterG.selectAll(".fuel-node").classed("active", false);
		d3.select("#info").text("Click on a fuel type to filter");
	} else {
		selectedFuel = d.type;
		window.updateMapFilter(selectedFuel, window.filteredYearRange);
		clusterG.selectAll(".fuel-node").classed("active", node => node.type === selectedFuel);
		d3.select("#info").text(`Filtered: ${selectedFuel} - Click again to clear`);
	}
}

// Drag handlers for force simulation
function dragstarted(event, d) {
	if (!event.active) fuelSimulation.alphaTarget(0.3).restart();
	d.fx = d.x;
	d.fy = d.y;
}

function dragged(event, d) {
	d.fx = event.x;
	d.fy = event.y;
}

function dragended(event, d) {
	if (!event.active) fuelSimulation.alphaTarget(0);
	d.fx = null;
	d.fy = null;
}

let lastYearFilter = undefined; // Track last year filter to avoid duplicate updates

// Global function to update year filter from timeline
window.updateYearFilter = function(yearRange) {
	console.log("[CLUSTER] updateYearFilter called - yearRange:", yearRange, "lastFilter was:", lastYearFilter);
	
	// Convert null to actual null for comparison
	const normalizedRange = (yearRange === null) ? null : yearRange;
	const normalizedLast = (lastYearFilter === null) ? null : lastYearFilter;
	
	// Check if this is a duplicate call
	let isSame = false;
	if (normalizedRange === null && normalizedLast === null) {
		isSame = true;
	} else if (normalizedRange === null || normalizedLast === null) {
		isSame = false;
	} else if (Array.isArray(normalizedRange) && Array.isArray(normalizedLast)) {
		isSame = JSON.stringify(normalizedRange) === JSON.stringify(normalizedLast);
	}
	
	if (isSame) {
		console.log("[CLUSTER] Filter unchanged, skipping duplicate update");
		return;
	}
	
	lastYearFilter = normalizedRange;
	window.filteredYearRange = normalizedRange;
	console.log("[CLUSTER] Filter changed, updating visualization");
	
	selectedFuel = null;
	clusterG.selectAll(".fuel-node").classed("active", false);
	const oldCount = clusterG.selectAll(".fuel-node").size();
	clusterG.selectAll(".fuel-node").remove();
	clusterG.selectAll(".fuel-label").remove();
	if (fuelSimulation) {
		fuelSimulation.stop();
	}
	initializeFuelClustering();
	const newCount = clusterG.selectAll(".fuel-node").size();
	console.log("[CLUSTER] Updated - removed", oldCount, "nodes, created", newCount, "new nodes");
	d3.select("#info").text("Click on a fuel type to filter");
};

// Make plantData accessible globally
window.plantData = [];
